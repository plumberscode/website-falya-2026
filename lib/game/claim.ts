import { createHash, randomInt } from "node:crypto";
import { type GameVoucher, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  canClaim,
  CLAIM_EVERY_DAYS,
  type ClaimedVoucher,
  type ClaimLimit,
  type Reward,
  VOUCHER_DAYS,
} from "./rewards";

const HOUR = 60 * 60 * 1000;

const CODE_LETTERS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // tanpa 0/O dan 1/I/L
const MAX_PER_IP_PER_DAY = 40; // longgar: satu IP operator seluler dipakai banyak orang

const newCode = () =>
  `FALYA-${Array.from({ length: 5 }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join("")}`;

/** Pukul 00.00 waktu Balikpapan (WITA, UTC+8), `days` hari setelah tanggal `from`. */
function witaMidnight(from: Date, days: number) {
  const wita = new Date(from.getTime() + 8 * HOUR);
  return new Date(
    Date.UTC(wita.getUTCFullYear(), wita.getUTCMonth(), wita.getUTCDate() + days) - 8 * HOUR,
  );
}

/** Akhir hari ke-VOUCHER_DAYS setelah klaim. */
const expiry = (now: Date) => new Date(witaMidnight(now, VOUCHER_DAYS + 1).getTime() - 1000);

const isActive = (v: GameVoucher, now: Date) => !v.redeemedAt && v.expiresAt > now;

/** Voucher yang masih menghalangi klaim baru: diambil minggu ini, atau masih aktif. */
const blocking = (now: Date): Prisma.GameVoucherWhereInput => ({
  replacedAt: null,
  OR: [
    { createdAt: { gte: witaMidnight(now, 1 - CLAIM_EVERY_DAYS) } },
    { redeemedAt: null, expiresAt: { gt: now } },
  ],
});

function limitFrom(vouchers: GameVoucher[], now: Date): ClaimLimit | null {
  if (!vouchers.length) return null;
  const until = vouchers.map((v) =>
    Math.max(
      witaMidnight(v.createdAt, CLAIM_EVERY_DAYS).getTime(),
      isActive(v, now) ? v.expiresAt.getTime() : 0,
    ),
  );
  return {
    until: new Date(Math.max(...until)).toISOString(),
    above: vouchers.every((v) => isActive(v, now))
      ? Math.max(...vouchers.map((v) => v.rewardScore))
      : null,
  };
}

export async function deviceLimit(deviceHash: string): Promise<ClaimLimit | null> {
  const now = new Date();
  return limitFrom(
    await prisma.gameVoucher.findMany({ where: { deviceHash, ...blocking(now) } }),
    now,
  );
}

export type ClaimInput = {
  ticketId: string;
  score: number;
  reward: Reward;
  playerName: string;
  phone: string;
  ip: string;
  deviceHash: string;
};

export type ClaimResult =
  | { ok: true; voucher: ClaimedVoucher; limit: ClaimLimit | null }
  | { ok: false; error: "TICKET_USED" | "RATE_LIMITED" }
  /** `limit` gabungan HP dan nomor; `deviceLimit` hanya milik HP ini. */
  | { ok: false; error: "LIMITED"; limit: ClaimLimit; deviceLimit: ClaimLimit | null };

async function attempt(input: ClaimInput, ipHash: string): Promise<ClaimResult> {
  const { ticketId, score, reward, playerName, phone, deviceHash } = input;
  return prisma.$transaction(async (tx) => {
    // Klaim dari HP atau nomor yang sama diproses bergiliran, supaya dua klaim
    // bersamaan tidak sama-sama lolos. Diurutkan agar tidak saling mengunci.
    for (const key of [`hp:${deviceHash}`, `wa:${phone}`].sort()) {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
    }
    const now = new Date();

    const used = await tx.gameVoucher.findUnique({ where: { ticketId } });
    if (used) {
      // Klik ganda, atau jawaban pertama hilang di jaringan: beri kode yang sama.
      return used.phone === phone && !used.replacedAt
        ? { ok: true, voucher: toClaimed(used), limit: limitFrom([used], now) }
        : { ok: false, error: "TICKET_USED" };
    }

    const today = await tx.gameVoucher.count({
      where: { ipHash, createdAt: { gt: new Date(now.getTime() - 24 * HOUR) } },
    });
    if (today >= MAX_PER_IP_PER_DAY) return { ok: false, error: "RATE_LIMITED" };

    const previous = await tx.gameVoucher.findMany({
      where: { AND: [blocking(now), { OR: [{ deviceHash }, { phone }] }] },
    });
    const limit = limitFrom(previous, now);
    if (limit && !canClaim(reward, limit)) {
      const own = previous.filter((v) => v.deviceHash === deviceHash);
      return { ok: false, error: "LIMITED", limit, deviceLimit: limitFrom(own, now) };
    }

    // Yang tersisa di `previous` adalah voucher aktif yang ditukar hadiah lebih tinggi.
    await tx.gameVoucher.updateMany({
      where: { id: { in: previous.map((v) => v.id) } },
      data: { activePhone: null, replacedAt: now },
    });
    // Voucher lama nomor ini yang sudah kedaluwarsa.
    await tx.gameVoucher.updateMany({ where: { activePhone: phone }, data: { activePhone: null } });

    const created = await tx.gameVoucher.create({
      data: {
        code: newCode(),
        ticketId,
        score,
        rewardScore: reward.score,
        rewardName: reward.name,
        minPurchase: reward.minPurchase,
        playerName,
        phone,
        activePhone: phone,
        ipHash,
        deviceHash,
        expiresAt: expiry(now),
      },
    });
    return { ok: true, voucher: toClaimed(created), limit: limitFrom([created], now) };
  });
}

export async function claimVoucher(input: ClaimInput): Promise<ClaimResult> {
  const ipHash = createHash("sha256")
    .update(`${process.env.JWT_SECRET_KEY}:${input.ip}`)
    .digest("hex");
  for (let tries = 0; ; tries++) {
    try {
      return await attempt(input, ipHash);
    } catch (error) {
      // Kode kembar, sangat jarang: coba lagi dengan kode lain.
      const conflict =
        error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
      if (!conflict || tries >= 3) throw error;
    }
  }
}

function toClaimed(v: {
  code: string;
  rewardName: string;
  minPurchase: number;
  expiresAt: Date;
  playerName: string;
}): ClaimedVoucher {
  return {
    code: v.code,
    rewardName: v.rewardName,
    minPurchase: v.minPurchase,
    expiresAt: v.expiresAt.toISOString(),
    playerName: v.playerName,
  };
}
