import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { cache } from "react";
import { prisma } from "@/lib/prisma";

const secretKey = process.env.JWT_SECRET_KEY || "rahasia-admin-falya-2026-super-aman";
const key = new TextEncoder().encode(secretKey);

export async function encrypt(payload: any) {
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d") // Sesi berlaku 7 hari
    .sign(key);
}

export async function decrypt(input: string): Promise<any> {
  try {
    const { payload } = await jwtVerify(input, key, {
      algorithms: ["HS256"],
    });
    return payload;
  } catch (error) {
    return null;
  }
}

export async function setAdminSession(userId: string, role: string) {
  const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const session = await encrypt({ userId, role, expires });

  const cookieStore = await cookies();
  cookieStore.set("admin_session", session, {
    expires,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });
}

export async function clearAdminSession() {
  const cookieStore = await cookies();
  cookieStore.delete("admin_session");
}

export type StaffSession = { userId: string; email: string; role: "admin" | "kasir" };

/**
 * Admin atau kasir yang sedang login. Hanya untuk fitur yang boleh dipakai
 * kasir (cek voucher); selain itu pakai getAdminSession. Role dibaca dari
 * database, bukan dari cookie, jadi akun yang dihapus atau diganti role-nya
 * langsung kehilangan akses.
 */
export const getStaffSession = cache(async (): Promise<StaffSession | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_session")?.value;
  if (!token) return null;
  const payload = await decrypt(token);
  if (typeof payload?.userId !== "string") return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: { id: true, email: true, role: true },
  });
  if (!user || (user.role !== "admin" && user.role !== "kasir")) return null;
  return { userId: user.id, email: user.email, role: user.role };
});

/** Sesi admin penuh. Null untuk kasir. */
export async function getAdminSession(): Promise<StaffSession | null> {
  const session = await getStaffSession();
  return session?.role === "admin" ? session : null;
}
