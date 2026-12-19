"use client";

import { Copy, useCopy } from "@/components/i18n";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";


import { cancelPredictionBetAction, placePredictionBetAction } from "@/app/predictions/actions";
import { usePredictionMarket } from "@/components/domain/use-prediction-market";
import flag from "@/assets/characters/flag-2.png";
import { dialogBodyClassName, ControlledDialog, DialogSheetHeader } from "@/components/responsive/adaptive-dialog";
import { useToast } from "@/components/ui/toast";
import type { PredictionBet } from "@/lib/predictions";
import { predictionMaxStake } from "@/lib/predictions";

type DialogState = { matchId: string; teamId: string; teamName: string; existingBet?: PredictionBet };

export function usePredictionBetDialog({ currentUserId, balance: initialBalance, bets: initialBets }: { currentUserId?: string; balance: number | null; bets: PredictionBet[] }) {
  const copyText = useCopy();
  const marketState = usePredictionMarket(initialBets, initialBalance, currentUserId);
  const { bets, balance } = marketState;
  const router = useRouter();
  const pathname = usePathname();
  const { showToast } = useToast();
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [stake, setStake] = useState(() => String(Math.min(1000, predictionMaxStake(balance ?? 0))));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function open(matchId: string, teamId: string, teamName: string) {
    if (!currentUserId) {
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    setStake(String(Math.min(1000, predictionMaxStake(balance ?? 0))));
    setError(null);
    setDialog({ matchId, teamId, teamName, existingBet: bets.find((bet) => bet.userId === currentUserId && bet.matchId === matchId && bet.status === "open") });
  }

  function submit() {
    if (!dialog) return;
    startTransition(async () => {
      try {
        const data = new FormData();
        data.set("matchId", dialog.matchId);
        data.set("teamId", dialog.teamId);
        data.set("stake", stake);
        const result = await placePredictionBetAction(data);
        marketState.placed(dialog.matchId, dialog.teamId, Number(stake), result);
        setDialog(null);
        showToast({
          title: copyText("{0} 승리 예측 확정", [copyText(dialog.teamName)]),
          description: "티켓 발권 완료. LP는 경기 결과에 따라 정산돼요.",
          tone: "success",
          iconSrc: flag.src,
        });
        router.refresh();
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : "예측을 등록하지 못했습니다.";
        setError(message);
        showToast({ title: message, tone: "error" });
      }
    });
  }

  function cancel() {
    if (!dialog?.existingBet) return;
    const existingBet = dialog.existingBet;
    startTransition(async () => {
      try {
        const data = new FormData();
        data.set("matchId", dialog.matchId);
        const result = await cancelPredictionBetAction(data);
        marketState.cancelled(dialog.matchId, result);
        setDialog(null);
        showToast({
          title: "예측 취소 완료",
          description: copyText("{0} LP가 반환됐어요.", [existingBet.stake.toLocaleString("ko-KR")]),
          tone: "success",
          iconSrc: flag.src,
        });
        router.refresh();
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : "예측을 취소하지 못했습니다.";
        setError(message);
        showToast({ title: message, tone: "error" });
      }
    });
  }

  return {
    open,
    pending,
    effectiveBets: bets,
    effectiveBalance: balance,
    modal: typeof document !== "undefined" && dialog
      ? <PredictionBetDialog dialog={dialog} balance={balance ?? 0} stake={stake} pending={pending} error={error} onStakeChange={setStake} onClose={() => setDialog(null)} onSubmit={submit} onCancel={cancel} />
      : null,
  };
}

function PredictionBetDialog({ dialog, balance, stake, pending, error, onStakeChange, onClose, onSubmit, onCancel }: { dialog: DialogState; balance: number; stake: string; pending: boolean; error: string | null; onStakeChange: (value: string) => void; onClose: () => void; onSubmit: () => void; onCancel: () => void }) {
  const copyText = useCopy();
  const amount = Number(stake);
  const maxStake = predictionMaxStake(balance);
  const valid = Number.isSafeInteger(amount) && amount >= 100 && amount <= maxStake;

  return (
    <ControlledDialog open onClose={onClose} labelledBy="quick-bet-title" panelClassName="sm:max-w-md">
        <DialogSheetHeader onClose={onClose} title={copyText("승부예측")} titleId="quick-bet-title" />

        <div className={dialogBodyClassName}>
            {dialog.existingBet ? (
              <div className="rounded-xl bg-[var(--ui-card-bg)] p-4">
                <p className="text-[13px] font-bold text-[var(--ui-ink)]">{copyText("이미 이 경기에")} {dialog.existingBet.stake.toLocaleString("ko-KR")} {copyText("LP를 사용했습니다.")}</p>
                <p className="mt-1 text-[12px] leading-[18px] text-[var(--ui-muted)]">{copyText("팀이나 금액을 바꾸려면 기존 예측을 취소한 뒤 다시 참여해 주세요.")}</p>
                <button type="button" onClick={onCancel} disabled={pending} className="mt-4 h-10 w-full rounded-lg bg-[var(--palette-tomato-butter-main)] text-[13px] font-black text-white transition hover:bg-[var(--palette-tomato-butter-hover)] disabled:opacity-50">{copyText("예측 취소하고 LP 환불")}</button>
              </div>
            ) : (
              <>
                <div className="flex items-end justify-between gap-3">
                  <label htmlFor="quick-prediction-stake" className="text-[13px] font-bold text-[var(--ui-ink)]">{copyText("사용할 LP")}</label>
                  <span className="text-[12px] font-medium text-[var(--ui-muted)]">{copyText("1회 한도")} {maxStake.toLocaleString("ko-KR")} LP</span>
                </div>
                <div className="mt-2 flex h-14 items-center rounded-xl border border-[var(--ui-border)] px-4 focus-within:border-[var(--ui-ink)]">
                  <input id="quick-prediction-stake" type="number" min={100} max={maxStake} step={100} value={stake} onChange={(event) => onStakeChange(event.target.value)} className="min-w-0 flex-1 bg-transparent text-sm font-medium tabular-nums text-[var(--ui-ink)] outline-none" />
                  <span className="text-[13px] font-black text-[var(--ui-muted)]">LP</span>
                </div>
                <div className="mt-3 grid grid-cols-4 gap-2">
                  {[0.25, 0.5, 0.75, 1].map((ratio) => (
                    <button key={ratio} type="button" onClick={() => onStakeChange(String(Math.max(100, Math.floor((maxStake * ratio) / 100) * 100)))} className="h-9 rounded-lg bg-[var(--ui-card-bg)] text-[12px] font-medium text-[var(--ui-text)] hover:opacity-80">{ratio === 1 ? copyText("최대") : `${ratio * 100}%`}</button>
                  ))}
                </div>
                <p className={`mt-3 text-[12px] font-medium leading-[18px] ${valid ? "text-[var(--ui-muted)]" : "text-red-500"}`}>{valid ? copyText("보유 {0} LP · 경기당 최대 20%, 상한 5,000 LP", [balance.toLocaleString("ko-KR")]) : copyText("100 LP 이상 {0} LP 이하로 입력해 주세요.", [maxStake.toLocaleString("ko-KR")])}</p>
                <button type="button" onClick={onSubmit} disabled={!valid || pending} className="mt-5 h-12 w-full rounded-xl bg-[var(--ui-ink)] text-[13px] font-black text-[var(--ui-surface)] transition hover:opacity-90 disabled:opacity-40">{pending ? copyText("처리 중...") : copyText("{0} LP로 확정", [amount.toLocaleString("ko-KR")])}</button>
              </>
            )}
            {error ? <p className="mt-3 text-center text-[12px] font-medium text-red-500"><Copy source={error} /></p> : null}
        </div>
      </ControlledDialog>
  );
}
