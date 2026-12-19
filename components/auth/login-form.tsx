"use client";

import { Copy, useCopy } from "@/components/i18n";
import Link from "next/link";
import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { SocialAuthButtons } from "@/components/auth/social-auth-buttons";
import { signInAction } from "@/lib/auth/actions";
import { INITIAL_AUTH_STATE } from "@/lib/auth/action-state";

export function LoginForm({ initialError, next = "/" }: { initialError?: string; next?: string }) {
  const copyText = useCopy();
  const [state, formAction, pending] = useActionState(
    signInAction,
    initialError ? { error: initialError } : INITIAL_AUTH_STATE,
  );

  return (
    <div className="flex flex-col gap-5">
      <form action={formAction} className="flex flex-col gap-4">
        <input type="hidden" name="next" value={next} />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="email" className="text-sm font-medium">
            {copyText("이메일")}
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            className="min-h-12 rounded-xl border bg-[var(--ui-surface)] px-3.5 py-2 text-base outline-none focus:border-[var(--accent)] sm:text-sm"
            style={{ borderColor: "var(--border)" }}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="password" className="text-sm font-medium">
            {copyText("비밀번호")}
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="min-h-12 rounded-xl border bg-[var(--ui-surface)] px-3.5 py-2 text-base outline-none focus:border-[var(--accent)] sm:text-sm"
            style={{ borderColor: "var(--border)" }}
          />
        </div>

        {state.error ? (
          <p role="alert" className="text-sm text-red-600">
            <Copy source={state.error} />
          </p>
        ) : null}

        <Button type="submit" disabled={pending}>
          {pending ? copyText("로그인 중…") : copyText("로그인")}
        </Button>

        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-base font-normal" style={{ color: "var(--muted)" }}>
          {copyText("계정이 없으신가요?")}{" "}
          <Link href="/signup" className="text-sm font-medium underline">
            {copyText("회원가입")}
          </Link>
          <Link href="/forgot-password" className="text-sm font-medium underline">
            {copyText("비밀번호 재설정")}
          </Link>
        </p>
      </form>

      <div className="flex items-center gap-3 text-[13px] font-medium text-[var(--ui-muted)]">
        <span className="h-px flex-1 bg-[var(--ui-border)]" />
        {copyText("또는")}
        <span className="h-px flex-1 bg-[var(--ui-border)]" />
      </div>

      <SocialAuthButtons next={next} />
    </div>
  );
}
