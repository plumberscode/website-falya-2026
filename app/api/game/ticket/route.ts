import { type NextRequest, NextResponse } from "next/server";
import { deviceLimit } from "@/lib/game/claim";
import { hasClaimed, newDevice, readDevice, saveDevice } from "@/lib/game/device";
import type { ClaimLimit } from "@/lib/game/rewards";
import { issueTicket } from "@/lib/game/ticket";

/**
 * Nomor acak bertanda tangan untuk satu permainan, beserta batas klaim HP ini
 * supaya game tidak menawarkan voucher yang nanti ditolak. POST supaya tidak
 * pernah di-cache.
 */
export async function POST(request: NextRequest) {
  const known = readDevice(request);
  const fresh = known ? null : newDevice();
  const deviceHash = known ?? fresh!.deviceHash;

  const ticket = issueTicket(deviceHash);
  if (!ticket) return Response.json({ error: "Voucher belum aktif." }, { status: 503 });

  let limit: ClaimLimit | null = null;
  if (hasClaimed(request)) {
    try {
      limit = await deviceLimit(deviceHash);
    } catch (error) {
      // Tetap boleh main; batasnya diperiksa lagi saat klaim.
      console.error("Batas klaim game tidak terbaca:", error);
    }
  }

  const response = NextResponse.json({ ...ticket, limit });
  if (fresh) saveDevice(response, fresh.id);
  return response;
}
