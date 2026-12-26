import { type NextRequest, NextResponse } from "next/server";
import { claimVoucher } from "@/lib/game/claim";
import { markClaimed, readDevice } from "@/lib/game/device";
import { formatDate, normalizePhone, rewardFor } from "@/lib/game/rewards";
import { parseRunLog, replay } from "@/lib/game/sim";
import { readTicket } from "@/lib/game/ticket";
import { clientIp } from "@/lib/member/dashboard";

const MAX_BODY = 100_000;
/** Kelonggaran jam: permainan tidak mungkin selesai lebih cepat dari durasinya. */
const CLOCK_SLACK_SECONDS = 1;

const fail = (status: number, error: string) => Response.json({ error }, { status });

const MESSAGES = {
  TICKET_USED: [409, "Permainan ini sudah ditukar voucher. Main lagi, yuk!"],
  RATE_LIMITED: [429, "Terlalu banyak klaim dari jaringan ini. Coba lagi besok, ya."],
} as const;

/**
 * Tukar satu permainan dengan voucher. Skor TIDAK diterima dari browser:
 * server memutar ulang ketukan pemain dan menghitungnya sendiri.
 */
export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY) return fail(413, "Data permainan terlalu besar.");
    body = JSON.parse(raw);
    if (!body || typeof body !== "object") throw new Error("bukan objek");
  } catch {
    return fail(400, "Data permainan tidak terbaca.");
  }

  const playerName = String(body.name ?? "")
    .replace(/\s+/g, " ")
    .trim();
  if (playerName.length < 2 || playerName.length > 60) return fail(400, "Isi namamu dulu, ya.");
  const phone = normalizePhone(String(body.phone ?? ""));
  if (!phone) return fail(400, "Nomor WhatsApp belum benar. Contoh: 0812 3456 7890.");

  const ticket = readTicket(body.ticket);
  const log = parseRunLog(body.log);
  if (!ticket || !log) return fail(400, "Permainan ini sudah kedaluwarsa. Main lagi, yuk!");

  const deviceHash = readDevice(request);
  if (deviceHash !== ticket.device) {
    return fail(400, "Browser ini memblokir cookie, jadi voucher belum bisa dibuat.");
  }

  const { score, seconds } = replay(ticket.seed, log);
  const elapsed = (Date.now() - ticket.issuedAt) / 1000;
  const reward = rewardFor(score);
  if (!reward || elapsed + CLOCK_SLACK_SECONDS < seconds) {
    return fail(422, "Skor permainan ini tidak bisa dipastikan. Main lagi, yuk!");
  }

  try {
    const result = await claimVoucher({
      ticketId: ticket.id,
      score,
      reward,
      playerName,
      phone,
      ip: clientIp(request.headers),
      deviceHash,
    });
    if (result.ok) {
      return markClaimed(NextResponse.json({ voucher: result.voucher, limit: result.limit }));
    }
    if (result.error === "LIMITED") {
      const { limit, deviceLimit } = result;
      const date = formatDate(limit.until);
      const error =
        limit.above === null
          ? `Voucher minggu ini sudah diambil. Bisa ambil lagi mulai ${date}.`
          : `Masih ada voucher aktif. Raih hadiah yang lebih tinggi untuk menukarnya, atau ambil lagi mulai ${date}.`;
      return NextResponse.json({ error, limit: deviceLimit }, { status: 409 });
    }
    const [status, message] = MESSAGES[result.error];
    return fail(status, message);
  } catch (error) {
    console.error("Klaim voucher game gagal:", error);
    return fail(
      503,
      "Voucher belum bisa dibuat. Skormu masih tersimpan di layar ini, coba lagi sebentar lagi.",
    );
  }
}
