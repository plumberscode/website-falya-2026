import type { ReactNode } from "react";
import { Search } from "lucide-react";
import { AdminTabs } from "@/components/admin/admin-tabs";
import { LogoutButton } from "@/components/admin/VoucherControls";
import { Button } from "@/components/ui/button";
import type { StaffSession } from "@/lib/auth";
import type { VoucherStatus } from "@/lib/game/admin";

/** Kerangka bersama /admin/voucher dan /admin/voucher/[code]. */
export function VoucherShell({
  children,
  code,
  role,
}: {
  children: ReactNode;
  code?: string;
  role: StaffSession["role"];
}) {
  return (
    <div className="w-full bg-[#fdfbfc] text-[#241b18] min-h-screen pt-28 pb-24">
      <div className="max-w-[1100px] mx-auto px-4 sm:px-6">
        <div className="flex items-end justify-between gap-4 mb-8 pb-6 border-b border-[#f3d5e3]/30">
          <div>
            <p className="text-xs text-[#665b56] mb-1">Game Falya Terbang</p>
            <h1 className="text-2xl sm:text-3xl font-extrabold">Cek Voucher</h1>
          </div>
          <LogoutButton />
        </div>
        {role === "admin" && <AdminTabs active="voucher" />}
        <form action="/admin/voucher" className="flex gap-2 max-w-md mb-8">
          <label className="flex-1">
            <span className="block text-sm font-semibold mb-1.5">Kode voucher</span>
            <input
              name="kode"
              defaultValue={code}
              required
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              placeholder="FALYA-7K3QX"
              className="w-full h-12 px-4 rounded-xl border border-[#ebd7c0] bg-white text-base font-semibold uppercase placeholder:font-normal placeholder:text-[#968b85] focus:outline-none focus:border-[#a82868] focus:ring-2 focus:ring-[#a82868]/20"
            />
          </label>
          <Button type="submit" className="h-12 self-end gap-2">
            <Search className="w-4 h-4" />
            Cek
          </Button>
        </form>
        {children}
      </div>
    </div>
  );
}

const LABELS: Record<VoucherStatus, [label: string, className: string]> = {
  active: ["Belum dipakai", "bg-emerald-100 text-emerald-800"],
  redeemed: ["Sudah dipakai", "bg-zinc-200 text-zinc-700"],
  expired: ["Kedaluwarsa", "bg-amber-100 text-amber-800"],
  replaced: ["Diganti voucher lain", "bg-zinc-200 text-zinc-700"],
};

export function StatusBadge({ status }: { status: VoucherStatus }) {
  const [label, className] = LABELS[status];
  return (
    <span
      className={`inline-block text-xs font-bold px-2.5 py-1 rounded-full whitespace-nowrap ${className}`}
    >
      {label}
    </span>
  );
}

export function MissingTable() {
  return (
    <p className="max-w-xl rounded-2xl border border-[#ebd7c0] bg-white p-5 text-sm">
      Tabel voucher belum ada di database website, jadi pemain juga belum bisa mengambil voucher.
      Jalankan berkas <code className="break-all">prisma/sql/2026-12-26-game-voucher.sql</code> satu
      kali di database itu.
    </p>
  );
}
