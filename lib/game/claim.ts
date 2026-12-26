import { createHash, randomInt } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { type ClaimedVoucher, type Reward, VOUCHER_DAYS } from "./rewards";

const CODE_LETTERS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // tanpa 0/O dan 1/I/L
const MAX_PER_IP_PER_DAY = 40; // longgar: satu IP operator seluler dipakai banyak orang

const newCode = () =>
  `FALYA-${Array.from({ length: 5 }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join("")}`;

/** Akhir hari ke-VOUCHER_DAYS setelah klaim, dalam waktu Balikpapan (WITA, UTC+8). */
function expiry(now: Date) {
  const wita = new Date(now.getTime() + (VOUCHER_DAYS * 24 + 8) * 60 * 60 * 1000);
  return new Date(
    Date.UTC(wita.getUTCFullYear(), wita.getUTCMonth(), wita.getUTCDate(), 15, 59, 59),
  );
}

export type ClaimInput = {
  ticketId: string;
  score: number;
  reward: Reward;
  playerName: string;
  phone: string;
  ip: string;
};

export type ClaimResult =
  | { ok: true; voucher: ClaimedVoucher }
  | { ok: false; error: "ACTIVE_VOUCHER" | "TICKET_USED" | "RATE_LIMITED" };

async function attempt(input: ClaimInput, ipHash: string): Promise<ClaimResult> {
  const { ticketId, score, reward, playerName, phone } = input;
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    const used = await tx.gameVoucher.findUnique({ where: { ticketId } });
    if (used) {
      // Jawaban pertama hilang di jaringan lalu pemain menekan lagi: beri kode yang sama.
      return used.phone === phone && !used.replacedAt
        ? { ok: true, voucher: toClaimed(used) }
        : { ok: false, error: "TICKET_USED" };
    }

    const today = await tx.gameVoucher.count({
      where: { ipHash, createdAt: { gt: new Date(now.getTime() - 24 * 60 * 60 * 1000) } },
    });
    if (today >= MAX_PER_IP_PER_DAY) return { ok: false, error: "RATE_LIMITED" };

    const active = await tx.gameVoucher.findUnique({ where: { activePhone: phone } });
    if (active) {
      // Klik ganda: klaim kembarannya selesai di antara dua pembacaan ini.
      if (active.ticketId === ticketId) return { ok: true, voucher: toClaimed(active) };
      const expired = active.expiresAt <= now;
      if (!expired && active.rewardScore >= reward.score)
        return { ok: false, error: "ACTIVE_VOUCHER" };
      await tx.gameVoucher.update({
        where: { id: active.id },
        data: { activePhone: null, replacedAt: expired ? null : now },
      });
    }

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
        expiresAt: expiry(now),
      },
    });
    return { ok: true, voucher: toClaimed(created) };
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
      // Dua klaim bersamaan atau kode kembar: indeks unik menolak salah satunya.
      // Coba lagi, dan kali ini baris pemenangnya sudah terlihat.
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
