import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { GameVoucher } from "@prisma/client";
import { RedeemButton } from "@/components/admin/VoucherControls";
import { MissingTable, StatusBadge, VoucherShell } from "@/components/admin/VoucherShell";
import { getStaffSession } from "@/lib/auth";
import {
  displayPhone,
  formatDateTime,
  isMissingTable,
  normalizeCode,
  type VoucherStatus,
  voucherStatus,
} from "@/lib/game/admin";
import { formatDate, rupiah } from "@/lib/game/rewards";
import { prisma } from "@/lib/prisma";

const HEADLINES: Record<VoucherStatus, string> = {
  active: "Voucher sah",
  redeemed: "Sudah dipakai, jangan diberi lagi",
  expired: "Voucher sudah kedaluwarsa",
  replaced: "Tidak berlaku, pemain sudah menukarnya dengan hadiah lebih tinggi",
};

export default async function AdminVoucherDetailPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const code = normalizeCode(decodeURIComponent((await params).code));
  const session = await getStaffSession();
  if (!session) redirect(`/admin/login?next=/admin/voucher/${code}`);

  let voucher: GameVoucher | null;
  try {
    voucher = await prisma.gameVoucher.findUnique({ where: { code } });
  } catch (error) {
    if (!isMissingTable(error)) throw error;
    return (
      <VoucherShell code={code} role={session.role}>
        <MissingTable />
      </VoucherShell>
    );
  }

  if (!voucher) {
    return (
      <VoucherShell code={code} role={session.role}>
        <Card tone="bad" headline="Kode tidak ditemukan">
          <p className="text-sm">
            {code} tidak pernah dibuat oleh game. Periksa lagi ketikannya. Kalau sudah benar, jangan
            beri hadiahnya.
          </p>
        </Card>
      </VoucherShell>
    );
  }

  const status = voucherStatus(voucher);
  return (
    <VoucherShell code={code} role={session.role}>
      <Card tone={status === "active" ? "good" : "bad"} headline={HEADLINES[status]}>
        <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2.5 text-sm mb-6">
          <Row label="Hadiah" strong>
            {voucher.rewardName} gratis
          </Row>
          <Row label="Minimal belanja" strong>
            {rupiah(voucher.minPurchase)}
          </Row>
          <Row label="Nomor WhatsApp" strong>
            {displayPhone(voucher.phone)}
          </Row>
          <Row label="Nama">{voucher.playerName}</Row>
          <Row label="Skor">{voucher.score}</Row>
          <Row label="Dibuat">{formatDateTime(voucher.createdAt)} WITA</Row>
          <Row label="Berlaku sampai">{formatDate(voucher.expiresAt)}</Row>
          <Row label="Status">
            <StatusBadge status={status} />
          </Row>
          {voucher.redeemedAt && (
            <Row label="Dipakai">
              {formatDateTime(voucher.redeemedAt)} WITA, ditandai {voucher.redeemedBy}
            </Row>
          )}
        </dl>
        {status === "active" && (
          <>
            <p className="text-sm mb-4">
              Cocokkan nomor di atas dengan nomor pengirim WhatsApp, dan pastikan belanjanya cukup.
            </p>
            <RedeemButton code={voucher.code} />
          </>
        )}
      </Card>
      <Link
        href="/admin/voucher"
        className="inline-flex items-center min-h-11 mt-4 text-sm font-semibold text-[#a82868]"
      >
        {session.role === "kasir" ? "Cek kode lain" : "Lihat semua voucher"}
      </Link>
    </VoucherShell>
  );
}

function Card({
  tone,
  headline,
  children,
}: {
  tone: "good" | "bad";
  headline: string;
  children: ReactNode;
}) {
  return (
    <section className="max-w-md rounded-3xl border border-[#ebd7c0] bg-white overflow-hidden">
      <h2
        className={`px-5 py-4 text-xl font-extrabold text-white ${tone === "good" ? "bg-[#3e7c59]" : "bg-[#c74343]"}`}
      >
        {headline}
      </h2>
      <div className="p-5">{children}</div>
    </section>
  );
}

function Row({
  label,
  strong,
  children,
}: {
  label: string;
  strong?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      <dt className="text-[#665b56]">{label}</dt>
      <dd className={`min-w-0 break-words ${strong ? "font-bold text-base" : ""}`}>{children}</dd>
    </>
  );
}
