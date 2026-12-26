import Link from "next/link";
import { redirect } from "next/navigation";
import type { GameVoucher } from "@prisma/client";
import { MissingTable, StatusBadge, VoucherShell } from "@/components/admin/VoucherShell";
import { getStaffSession } from "@/lib/auth";
import {
  displayPhone,
  formatDateTime,
  isMissingTable,
  normalizeCode,
  voucherStatus,
} from "@/lib/game/admin";
import { prisma } from "@/lib/prisma";

const LIMIT = 100;

export default async function AdminVoucherPage({
  searchParams,
}: {
  searchParams: Promise<{ kode?: string | string[] }>;
}) {
  const session = await getStaffSession();
  if (!session) redirect("/admin/login?next=/admin/voucher");
  const { kode } = await searchParams;
  if (typeof kode === "string" && kode.trim()) {
    redirect(`/admin/voucher/${encodeURIComponent(normalizeCode(kode))}`);
  }

  // Kasir hanya mengecek kode yang dibawa pembeli, bukan membaca daftar nama
  // dan nomor WhatsApp semua pemain.
  if (session.role === "kasir") {
    return (
      <VoucherShell role={session.role}>
        <p className="text-sm text-[#665b56] max-w-md">
          Ketik kode voucher dari pembeli, lalu tekan Cek.
        </p>
      </VoucherShell>
    );
  }

  let vouchers: GameVoucher[];
  let total: number;
  let redeemed: number;
  try {
    [vouchers, total, redeemed] = await Promise.all([
      prisma.gameVoucher.findMany({ orderBy: { createdAt: "desc" }, take: LIMIT }),
      prisma.gameVoucher.count(),
      prisma.gameVoucher.count({ where: { redeemedAt: { not: null } } }),
    ]);
  } catch (error) {
    if (!isMissingTable(error)) throw error;
    return (
      <VoucherShell role={session.role}>
        <MissingTable />
      </VoucherShell>
    );
  }

  return (
    <VoucherShell role={session.role}>
      <h2 className="text-lg font-bold">Voucher terbaru</h2>
      <p className="text-sm text-[#665b56] mb-4">
        {total} voucher dibuat, {redeemed} sudah dipakai.
        {total > LIMIT && ` Yang tampil ${LIMIT} terbaru.`}
      </p>
      {vouchers.length === 0 ? (
        <p className="rounded-2xl border border-[#ebd7c0] bg-white p-5 text-sm">
          Belum ada voucher. Kode pertama muncul di sini setelah ada pemain yang mengambil hadiah.
        </p>
      ) : (
        <ul className="rounded-2xl border border-[#ebd7c0] bg-white divide-y divide-[#f0e4d6]">
          {vouchers.map((v) => (
            <li key={v.id}>
              <Link
                href={`/admin/voucher/${v.code}`}
                className="grid grid-cols-[1fr_auto] sm:grid-cols-[9rem_1fr_1fr_auto] gap-x-4 gap-y-0.5 items-center p-4 text-sm hover:bg-[#faf0f4] first:rounded-t-2xl"
              >
                <span className="font-bold text-[#a82868]">{v.code}</span>
                <span className="sm:order-last justify-self-end">
                  <StatusBadge status={voucherStatus(v)} />
                </span>
                <span className="col-span-2 sm:col-span-1 font-semibold break-words min-w-0">
                  {v.rewardName}{" "}
                  <span className="font-normal text-[#665b56]">untuk {v.playerName}</span>
                </span>
                <span className="col-span-2 sm:col-span-1 text-[#665b56]">
                  {displayPhone(v.phone)}, {formatDateTime(v.createdAt)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </VoucherShell>
  );
}
