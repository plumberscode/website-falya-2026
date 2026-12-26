import { createHash, randomBytes } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { CLAIM_EVERY_DAYS } from "./rewards";

/**
 * Pengenal HP pemain: nomor acak di cookie yang tidak terbaca skrip. Yang
 * tersimpan di database hanya hash-nya. Menghapus data browser membuat HP
 * terlihat baru; itu batas yang diterima, dan nomor WhatsApp tetap dibatasi.
 */
const DEVICE = "falya_hp";
/** Penanda pernah klaim, supaya HP yang belum pernah klaim tidak perlu dicek ke database. */
const CLAIMED = "falya_klaim";
const DAY = 24 * 60 * 60;

const cookie = (maxAge: number) => ({
  maxAge,
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/api/game",
});

const hash = (id: string) => createHash("sha256").update(id).digest("base64url");

export function readDevice(request: NextRequest): string | null {
  const id = request.cookies.get(DEVICE)?.value;
  return id ? hash(id) : null;
}

export const newDevice = () => {
  const id = randomBytes(18).toString("base64url");
  return { id, deviceHash: hash(id) };
};

export function saveDevice(response: NextResponse, id: string) {
  response.cookies.set(DEVICE, id, cookie(365 * DAY));
}

export const hasClaimed = (request: NextRequest) => request.cookies.has(CLAIMED);

export function markClaimed(response: NextResponse) {
  response.cookies.set(CLAIMED, "1", cookie((CLAIM_EVERY_DAYS + 1) * DAY));
  return response;
}
