import type { GameVoucher } from "@prisma/client";

export type VoucherStatus = "active" | "redeemed" | "expired" | "replaced";

export function voucherStatus(v: GameVoucher, now = new Date()): VoucherStatus {
  if (v.redeemedAt) return "redeemed";
  if (v.replacedAt) return "replaced";
  return v.expiresAt <= now ? "expired" : "active";
}

/** Terima "falya 7k3qx", "7K3QX", atau kode lengkap. */
export function normalizeCode(input: string): string {
  const text = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return `FALYA-${text.replace(/^FALYA/, "")}`;
}

/** "6281234567890" menjadi "0812-3456-7890", seperti yang tampil di WhatsApp admin. */
export function displayPhone(phone: string): string {
  return phone.replace(/^62/, "0").replace(/^(\d{4})(\d{4})(\d+)$/, "$1-$2-$3");
}

/** Tanggal dan jam WITA. */
export const formatDateTime = (value: Date) =>
  value.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Makassar",
  });

/** Prisma P2021: tabelnya belum dibuat di database ini. */
export const isMissingTable = (error: unknown) =>
  typeof error === "object" && error !== null && "code" in error && error.code === "P2021";
