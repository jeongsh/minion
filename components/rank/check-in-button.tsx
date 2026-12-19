"use client";

import { Copy, useCopy } from "@/components/i18n";
import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";

import flag from "@/assets/characters/flag-3.png";
import { useToast } from "@/components/ui/toast";
import { INITIAL_ATTENDANCE_STATE } from "@/lib/auth/action-state";
import { checkInAction } from "@/lib/auth/actions";

const CONFETTI_PARTICLES = [
  { x: "-38px", y: "-22px", delay: "0ms" },
  { x: "-22px", y: "-38px", delay: "35ms" },
  { x: "4px", y: "-44px", delay: "20ms" },
  { x: "30px", y: "-34px", delay: "55ms" },
  { x: "42px", y: "-14px", delay: "15ms" },
  { x: "-32px", y: "14px", delay: "45ms" },
  { x: "28px", y: "18px", delay: "65ms" },
];

export function CheckInButton({ alreadyChecked }: { alreadyChecked: boolean }) {
  const copyText = useCopy();
  const router = useRouter();
  const { showToast } = useToast();
  const [state, formAction, pending] = useActionState(
    checkInAction,
    INITIAL_ATTENDANCE_STATE,
  );

  const done = alreadyChecked || state.status === "success" || state.status === "already";
  const justChecked = state.status === "success";

  useEffect(() => {
    if (!justChecked) return;
    showToast({
      title: "출석 도장 쾅!",
      description: "+100 LP 적립 완료",
      tone: "success",
      iconSrc: flag.src,
    });
    // 서버 액션은 revalidate 없이 즉시 반환한다. LP/랭크 표시는 배경에서 갱신.
    router.refresh();
  }, [justChecked, showToast, router]);

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <div className="relative">
        {justChecked ? (
          <span className="check-in-confetti" aria-hidden>
            {CONFETTI_PARTICLES.map((particle, index) => (
              <span
                key={index}
                style={
                  {
                    "--confetti-x": particle.x,
                    "--confetti-y": particle.y,
                    "--confetti-delay": particle.delay,
                  } as React.CSSProperties
                }
              />
            ))}
          </span>
        ) : null}
        <button
          type="submit"
          disabled={pending || done}
          className={`relative min-h-9 w-full rounded-lg px-4 text-[13px] font-medium text-[var(--accent-foreground)] transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-70 sm:min-h-11 sm:text-sm ${
            justChecked ? "kitsch-pop" : ""
          }`}
          style={{ backgroundColor: "var(--accent)" }}
        >
          {done ? copyText("오늘 출석 완료") : pending ? copyText("처리 중...") : copyText("출석체크 (+100 LP)")}
        </button>
      </div>
      {state.message && state.status !== "success" ? (
        <p
          role="status"
          className="text-sm"
          style={{
            color: state.status === "error" ? "#dc2626" : "var(--muted)",
          }}
        >
          <Copy source={state.message} />
        </p>
      ) : null}
    </form>
  );
}
