"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import { logoutAction } from "@/app/actions/auth";
import { redeemVoucher } from "@/app/actions/voucher";
import { Button } from "@/components/ui/button";

export function LogoutButton() {
  const router = useRouter();
  return (
    <Button
      onClick={async () => {
        await logoutAction();
        toast.success("Berhasil logout");
        router.push("/admin/login");
      }}
      variant="ghost"
      className="text-[#c74343] hover:bg-red-50 text-xs flex items-center gap-1 w-fit"
    >
      <LogOut className="w-3.5 h-3.5" />
      Logout
    </Button>
  );
}

/** Dua langkah, karena tanda "sudah dipakai" tidak bisa dibatalkan. */
export function RedeemButton({ code }: { code: string }) {
  const [asking, setAsking] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const redeem = () =>
    startTransition(async () => {
      const result = await redeemVoucher(code);
      if (result.success) toast.success("Voucher ditandai sudah dipakai.");
      else toast.error(result.error);
      setAsking(false);
      router.refresh();
    });

  if (!asking) {
    return (
      <Button size="lg" className="w-full" onClick={() => setAsking(true)}>
        Tandai sudah dipakai
      </Button>
    );
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-center">Setelah ditandai, kode ini tidak bisa dipakai lagi.</p>
      <Button size="lg" className="w-full" disabled={pending} onClick={redeem}>
        {pending ? "Menyimpan…" : "Ya, hadiah sudah diberikan"}
      </Button>
      <Button
        variant="outline"
        className="w-full"
        disabled={pending}
        onClick={() => setAsking(false)}
      >
        Batal
      </Button>
    </div>
  );
}
