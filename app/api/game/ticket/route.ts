import { issueTicket } from "@/lib/game/ticket";

/** Nomor acak bertanda tangan untuk satu permainan. POST supaya tidak pernah di-cache. */
export async function POST() {
  const ticket = issueTicket();
  if (!ticket) return Response.json({ error: "Voucher belum aktif." }, { status: 503 });
  return Response.json(ticket);
}
