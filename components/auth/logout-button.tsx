"use client";

import { useCopy } from "@/components/i18n";
import { signOutAction } from "@/lib/auth/actions";

export function LogoutButton({ className }: { className?: string }) {
  const copyText = useCopy();
  return (
    <form action={signOutAction}>
      <button
        type="submit"
        className={className ?? "text-sm font-bold text-[var(--muted)] hover:underline"}
      >
        {copyText("로그아웃")}
      </button>
    </form>
  );
}
