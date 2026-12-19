"use client";

import { Copy, useCopy } from "@/components/i18n";
import { Check, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export type PollOption = { id: string; label: string };

type Tally = { counts: Record<string, number>; total: number; myOptionId: string | null; signedIn: boolean };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function pollStorageId(value: string, namespace: "option" | "poll") {
  if (UUID_PATTERN.test(value)) return value.toLowerCase();
  const input = `${namespace}:${value}`;
  const seeds = [0x811c9dc5, 0x9e3779b9, 0x85ebca6b, 0xc2b2ae35];
  let hex = seeds.map((seed) => {
    let hash = seed;
    for (let index = 0; index < input.length; index += 1) {
      hash ^= input.charCodeAt(index);
      hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(16).padStart(8, "0");
  }).join("");
  hex = `${hex.slice(0, 12)}5${hex.slice(13, 16)}a${hex.slice(17)}`;
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
/** 읽기 모드: 실제 투표. 투표 전에는 득표를 감추고, 투표하면 막대와 비율을 보여준다. */
export function PollVoter({ pollId, options, question }: { pollId: string; options: PollOption[]; question: string }) {
  const copyText = useCopy();
  const storagePollId = pollStorageId(pollId, "poll");

  const initialRead = useRef<AbortController | null>(null);
  const voting = useRef(false);
  const [tally, setTally] = useState<Tally | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** 서버 응답을 기다리지 않고 클릭 즉시 반영한다. 실패하면 이전 상태로 되돌린다. */
  function optimisticTally(current: Tally, storageOptionId: string): Tally {
    const counts = { ...current.counts };
    const decrement = (id: string) => {
      counts[id] = Math.max(0, (counts[id] ?? 0) - 1);
    };

    if (current.myOptionId === storageOptionId) {
      decrement(storageOptionId);
      return { ...current, counts, myOptionId: null, total: Math.max(0, current.total - 1) };
    }

    const total = current.myOptionId ? current.total : current.total + 1;
    if (current.myOptionId) decrement(current.myOptionId);
    counts[storageOptionId] = (counts[storageOptionId] ?? 0) + 1;
    return { ...current, counts, myOptionId: storageOptionId, total };
  }

  useEffect(() => {
    // 언마운트 후 setState 하지 않도록 플래그로 끊는다.
    let cancelled = false;
    const controller = new AbortController();
    initialRead.current = controller;
    (async () => {
      try {
        const response = await fetch(`/api/polls/${storagePollId}`, { cache: "no-store", signal: controller.signal });
        if (!cancelled && !controller.signal.aborted && !voting.current && response.ok) {
          const next = await response.json();
          if (!cancelled && !controller.signal.aborted && !voting.current) setTally(next);
        }
      } catch {
        // 집계 실패는 투표 UI를 막지 않는다.
      }
    })();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [storagePollId]);

  async function vote(optionId: string) {
    if (voting.current) return;
    voting.current = true;
    initialRead.current?.abort();
    const storageOptionId = pollStorageId(optionId, "option");
    const previousTally = tally;
    setTally(optimisticTally(previousTally ?? { counts: {}, total: 0, myOptionId: null, signedIn: false }, storageOptionId));
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/polls/${storagePollId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ optionId: storageOptionId }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setTally(previousTally);
        setError(payload.error ?? "투표에 실패했어요.");
        return;
      }
      setTally(payload);
    } catch (caught) {
      setTally(previousTally);
      setError(caught instanceof Error ? caught.message : "투표를 처리하지 못했어요.");
    } finally {
      voting.current = false;
      setBusy(false);
    }
  }

  const voted = Boolean(tally?.myOptionId);
  const total = tally?.total ?? 0;

  return (
    <div className="my-4 flex flex-col gap-3 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] p-3 md:p-4">
      {question ? <p className="text-[16px] font-bold leading-6 text-[var(--ui-ink)]">{question}</p> : null}

      <div className="flex flex-col gap-2">
        {options.map((option) => {
          const storageOptionId = pollStorageId(option.id, "option");
          const count = tally?.counts[storageOptionId] ?? 0;
          const percent = voted && total > 0 ? Math.round((count / total) * 100) : 0;
          const mine = tally?.myOptionId === storageOptionId;

          return (
            <button
              key={option.id}
              type="button"
              onClick={() => vote(option.id)}
              disabled={busy}
              className={`relative flex min-h-12 items-center justify-between gap-3 overflow-hidden rounded-lg border px-3 text-left transition-colors disabled:opacity-60 ${
                mine
                  ? "border-[var(--accent)] bg-[color-mix(in_srgb,var(--accent)_5%,var(--ui-surface))]"
                  : "border-[var(--ui-border)] bg-[var(--ui-surface)] hover:border-[var(--ui-muted)] hover:bg-[var(--ui-surface-muted)]"
              }`}
            >
              {voted ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 bg-[var(--accent)] opacity-[0.12] transition-[width]"
                  style={{ width: `${percent}%` }}
                />
              ) : null}
              <span className="relative flex min-w-0 items-center text-[14px] font-medium text-[var(--ui-ink)]">
                <span className="truncate">{option.label || copyText("(빈 선택지)")}</span>
              </span>
              {voted ? (
                <span className="relative inline-flex shrink-0 items-center gap-1.5 text-[13px] font-medium text-[var(--ui-text)]">
                  {mine ? <Check size={15} strokeWidth={2.5} className="text-[var(--accent)]" /> : null}
                  <span>{percent}%</span>
                  <span className="text-[var(--ui-muted)]">{copyText("{0}표", [count])}</span>
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="flex min-h-5 flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[13px] font-medium text-[var(--ui-muted)]">
        {busy ? (
          <span className="inline-flex items-center gap-1">
            <Loader2 size={14} className="animate-spin" /> {copyText("처리 중…")}
          </span>
        ) : (
          <>
            <span>{copyText("총 {0}명 참여", [total])}</span>
            <span>{voted ? copyText("선택을 다시 누르면 취소할 수 있어요.") : copyText("선택하면 결과를 확인할 수 있어요.")}</span>
          </>
        )}
      </div>

      {error ? <p className="text-[13px] font-medium text-red-500"><Copy source={error} /></p> : null}
    </div>
  );
}
