/** Aturan voucher game. Dipakai browser dan server. */
export type Reward = { score: number; name: string; minPurchase: number };

export const REWARDS: readonly Reward[] = [
  { score: 10, name: "1 Es Teh", minPurchase: 50_000 },
  { score: 20, name: "1 Risol Mayo", minPurchase: 70_000 },
  { score: 35, name: "1 Risol Mozza", minPurchase: 100_000 },
];

export const VOUCHER_DAYS = 14;

/** Hadiah tertinggi untuk skor ini. */
export function rewardFor(score: number): Reward | null {
  return REWARDS.findLast((r) => score >= r.score) ?? null;
}

export function nextReward(score: number): Reward | null {
  return REWARDS.find((r) => score < r.score) ?? null;
}

export const rupiah = (value: number) => `Rp${value.toLocaleString("id-ID")}`;

/** Tanggal dalam waktu Balikpapan (WITA), mis. "9 Januari 2027". */
export const formatDate = (value: string | Date) =>
  new Date(value).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Makassar",
  });

/** "0812-3456-7890" / "+62 812..." menjadi "6281234567890"; null kalau bukan nomor HP Indonesia. */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/\D/g, "").replace(/^(?:620?|0)/, "");
  return /^8\d{8,11}$/.test(digits) ? `62${digits}` : null;
}

/** Yang diterima pemain setelah klaim, juga yang disimpan di HP-nya. */
export type ClaimedVoucher = {
  code: string;
  rewardName: string;
  minPurchase: number;
  expiresAt: string;
  playerName: string;
};

export function claimMessage(v: ClaimedVoucher, origin: string): string {
  return [
    "Halo Falya, saya dapat voucher dari game Falya Terbang!",
    "",
    `Kode: *${v.code}*`,
    `Hadiah: ${v.rewardName} gratis`,
    `Minimal belanja: ${rupiah(v.minPurchase)}`,
    `Berlaku sampai: ${formatDate(v.expiresAt)}`,
    `Nama: ${v.playerName}`,
    "",
    "Saya mau pesan:",
    "",
    `(Cek admin: ${origin}/admin/voucher/${v.code})`,
  ].join("\n");
}
