"use server";

import { revalidatePath } from "next/cache";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/** Tandai voucher game sudah dipakai. Hanya berhasil satu kali per kode. */
export async function redeemVoucher(code: string) {
  const session = await getAdminSession();
  if (!session) return { success: false, error: "Sesi admin habis. Silakan login lagi." };

  try {
    const now = new Date();
    const admin = await prisma.user.findUnique({ where: { id: String(session.userId) } });
    if (!admin) return { success: false, error: "Akun admin tidak ditemukan. Silakan login lagi." };
    // Syaratnya ada di WHERE, jadi dua admin yang menekan bersamaan tidak
    // bisa sama-sama berhasil.
    const { count } = await prisma.gameVoucher.updateMany({
      where: { code, redeemedAt: null, replacedAt: null, expiresAt: { gt: now } },
      data: { redeemedAt: now, redeemedBy: admin.email, activePhone: null },
    });
    revalidatePath("/admin/voucher", "layout");
    if (!count) return { success: false, error: "Voucher ini sudah tidak bisa dipakai." };
    return { success: true };
  } catch (error) {
    console.error("Gagal menandai voucher:", error);
    return { success: false, error: "Gagal menyimpan. Coba lagi." };
  }
}
