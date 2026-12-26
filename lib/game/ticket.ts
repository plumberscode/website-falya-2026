import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { SIM_VERSION } from "./sim";

/**
 * Tiket permainan: nomor acak penentu rintangan, ditandatangani server. Tidak
 * disimpan di database, jadi bermain tidak membebani database sama sekali;
 * yang tercatat hanya tiket yang sudah ditukar voucher (GameVoucher.ticketId).
 */
const MAX_AGE_MS = 6 * 60 * 60 * 1000;

/**
 * Kunci khusus game, diturunkan dari JWT_SECRET_KEY. JANGAN menandatangani
 * tiket dengan JWT_SECRET_KEY langsung: tanda tangan kunci itu diterima
 * sebagai sesi admin (lihat proxy.ts). Sengaja tanpa kunci cadangan di
 * produksi, karena repo ini publik.
 */
function gameKey(): Buffer | null {
  const secret =
    process.env.JWT_SECRET_KEY ||
    (process.env.NODE_ENV === "production" ? "" : "khusus-pengembangan");
  if (!secret) return null;
  return createHmac("sha256", secret).update("falya-game-ticket").digest();
}

const sign = (body: string, key: Buffer) => createHmac("sha256", key).update(body).digest();

/** Tiket terikat ke satu HP, jadi menghapus cookie setelah main tidak menolong. */
export function issueTicket(device: string): { ticket: string; seed: number } | null {
  const key = gameKey();
  if (!key) {
    console.error("JWT_SECRET_KEY belum di-set: voucher game tidak aktif.");
    return null;
  }
  const seed = randomInt(2 ** 32);
  const body = [SIM_VERSION, randomBytes(9).toString("base64url"), seed, Date.now(), device].join(
    ".",
  );
  return { ticket: `${body}.${sign(body, key).toString("base64url")}`, seed };
}

export type Ticket = { id: string; seed: number; issuedAt: number; device: string };

export function readTicket(ticket: unknown): Ticket | null {
  const key = gameKey();
  if (!key || typeof ticket !== "string" || ticket.length > 200) return null;
  const cut = ticket.lastIndexOf(".");
  const body = ticket.slice(0, cut);
  const given = Buffer.from(ticket.slice(cut + 1), "base64url");
  const expected = sign(body, key);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  const [version, id, seed, issuedAt, device] = body.split(".");
  if (Number(version) !== SIM_VERSION || Date.now() - Number(issuedAt) > MAX_AGE_MS) return null;
  if (!device) return null;
  return { id, seed: Number(seed), issuedAt: Number(issuedAt), device };
}
