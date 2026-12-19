"use client";

import { useLocale } from "next-intl";
import { Copy, useCopy } from "@/components/i18n";
import { Button } from "@/components/ui/button";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { ChevronLeft, ChevronRight, Clock3, Coins } from "lucide-react";

import { cancelPredictionBetAction, placePredictionBetAction } from "@/app/predictions/actions";
import { usePredictionMarket } from "@/components/domain/use-prediction-market";
import flag from "@/assets/characters/flag-2.png";
import { ScheduleTodayScroll } from "@/components/domain/schedule-today-scroll";
import { dialogBodyClassName, ControlledDialog, DialogSheetHeader } from "@/components/responsive/adaptive-dialog";
import { AdSlot } from "@/components/ui/ad-slot";
import { KitschEmptyState } from "@/components/ui/kitsch-empty-state";
import { TeamLogo } from "@/components/ui/team-logo";
import { useToast } from "@/components/ui/toast";
import { predictionMarketForMatch, predictionMaxStake, type PredictionBet, type PredictionRanking, type PredictionMarketAggregate } from "@/lib/predictions";
import type { Match, Team, Tournament } from "@/lib/types";
import { isBlackPredictionColor, predictionSelectionOpacity } from "@/lib/prediction-colors";
import { dateKeyKST, matchHref } from "@/lib/view-data";

const PREDICTION_DAY_SECTION_PREFIX = "prediction-day";

type PredictionBoardProps = {
  matches: Match[];
  navigation: { current: string; previous: string | null; next: string | null };
  teams: Team[];
  tournaments: Tournament[];
  bets: PredictionBet[];
  markets?: PredictionMarketAggregate[];
  currentUserId?: string;
  balance: number | null;
  now: number;
  leaderboard: PredictionRanking[];
};

type BetDialog = { matchId: string; teamId: string; teamName: string; existingBet?: PredictionBet };

function dateLabel(date: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { timeZone: "Asia/Seoul", month: "long", day: "numeric", weekday: "long" }).format(new Date(date));
}

function timeLabel(date: string) {
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(date));
}

function deadlineLabel(date: string, closed: boolean, now: number, locale: string) {
  if (closed) return "예측 마감";
  const minutes = Math.max(0, Math.floor((new Date(date).getTime() - now) / 60000));
  if (locale !== "ko") {
    const relative = new Intl.RelativeTimeFormat(locale, { style: "short" });
    if (minutes < 60) return relative.format(minutes, "minute");
    if (minutes < 1440) return relative.format(Math.floor(minutes / 60), "hour");
    return relative.format(Math.floor(minutes / 1440), "day");
  }
  if (minutes < 60) return `${minutes}분 남음`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}시간 남음`;
  return `${Math.floor(minutes / 1440)}일 남음`;
}

function teamColor(team: Team | undefined) {
  const color = team?.primaryColor;
  return color && /^#[\da-f]{6}$/i.test(color) ? color : "#3b3f46";
}

export function PredictionBoard({ matches, navigation, teams, tournaments, bets: initialBets, markets, currentUserId, balance: initialBalance, now, leaderboard }: PredictionBoardProps) {
  const locale = useLocale();
  const copyText = useCopy();
  const marketState = usePredictionMarket(initialBets, initialBalance, currentUserId);
  const { bets, balance } = marketState;
  const router = useRouter();
  const { showToast } = useToast();
  const [tournamentFilter, setTournamentFilter] = useState({ week: navigation.current, tournament: "all" });
  const selectedTournament = tournamentFilter.week === navigation.current ? tournamentFilter.tournament : "all";
  const [dialog, setDialog] = useState<BetDialog | null>(null);
  const [stake, setStake] = useState(() => String(Math.min(1000, predictionMaxStake(balance ?? 0))));
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const teamMap = useMemo(() => new Map(teams.map((team) => [team.id, team])), [teams]);
  const tournamentMap = useMemo(() => new Map(tournaments.map((item) => [item.id, item])), [tournaments]);
  const tournamentIds = Array.from(new Set(matches.map((match) => match.tournamentId)));
  const filteredMatches = matches
    .filter((match) => selectedTournament === "all" || match.tournamentId === selectedTournament)
    .sort((a, b) => new Date(a.matchDate).getTime() - new Date(b.matchDate).getTime());
  const groupedEntries = Array.from(
    filteredMatches.reduce((map, match) => {
      const key = dateKeyKST(match.matchDate);
      map.set(key, [...(map.get(key) ?? []), match]);
      return map;
    }, new Map<string, Match[]>()),
  );
  const todayKey = dateKeyKST(new Date(now).toISOString());
  const scrollTargetDateKey = groupedEntries.find(([date]) => date >= todayKey)?.[0] ?? groupedEntries[groupedEntries.length - 1]?.[0];

  function moveWeek(week: string | null) {
    if (week) router.push(`/predictions?week=${week}`, { scroll: false });
  }

  function selectTournament(tournament: string) {
    setTournamentFilter({ week: navigation.current, tournament });
  }

  function openBetDialog(match: Match, team: Team | undefined) {
    if (!currentUserId) {
      router.push("/login?next=/predictions");
      return;
    }
    if (!team) return;
    const existingBet = bets.find((bet) => bet.userId === currentUserId && bet.matchId === match.id && bet.status === "open");
    setStake(String(Math.min(1000, predictionMaxStake(balance ?? 0))));
    setError(null);
    setDialog({ matchId: match.id, teamId: team.id, teamName: team.shortName, existingBet });
  }

  function submitBet() {
    if (!dialog) return;
    startTransition(async () => {
      try {
        const formData = new FormData();
        formData.set("matchId", dialog.matchId);
        formData.set("teamId", dialog.teamId);
        formData.set("stake", stake);
        const result = await placePredictionBetAction(formData);
        marketState.placed(dialog.matchId, dialog.teamId, Number(stake), result);
        setError(null);
        setDialog(null);
        showToast({
          title: copyText("{0} 승리 예측 확정", [dialog.teamName]),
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

  function cancelBet() {
    if (!dialog?.existingBet) return;
    const existingBet = dialog.existingBet;
    startTransition(async () => {
      try {
        const formData = new FormData();
        formData.set("matchId", dialog.matchId);
        const result = await cancelPredictionBetAction(formData);
        marketState.cancelled(dialog.matchId, result);
        setError(null);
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

  return (
    <div>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <section className="rounded-2xl border border-[var(--ui-border)] bg-[var(--ui-surface)] px-4 py-4 dark:bg-[var(--ui-surface-muted)] sm:px-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center justify-start gap-1 sm:w-auto">
                <button type="button" onClick={() => moveWeek(navigation.previous)} disabled={!navigation.previous} className="grid h-9 w-9 place-items-center rounded-lg text-[var(--ui-muted)] transition hover:bg-[var(--ui-surface)] hover:text-[var(--ui-ink)] disabled:opacity-30" aria-label={copyText("이전 주")}><ChevronLeft size={18} /></button>
                <p className="min-w-[118px] text-center text-[15px] font-black text-[var(--ui-ink)]">{navigation.current.replaceAll("-", ".")}</p>
                <button type="button" onClick={() => moveWeek(navigation.next)} disabled={!navigation.next} className="grid h-9 w-9 place-items-center rounded-lg text-[var(--ui-muted)] transition hover:bg-[var(--ui-surface)] hover:text-[var(--ui-ink)] disabled:opacity-30" aria-label={copyText("다음 주")}><ChevronRight size={18} /></button>
              </div>
              <div className="hidden h-6 w-px bg-[var(--ui-border)] sm:block" />
              <div className="hidden w-full min-w-0 gap-2 overflow-x-auto sm:flex sm:flex-1">
                <FilterButton active={selectedTournament === "all"} onClick={() => selectTournament("all")}>{copyText("전체")}</FilterButton>
                {tournamentIds.map((id) => <FilterButton key={id} active={selectedTournament === id} onClick={() => selectTournament(id)}>{tournamentMap.get(id)?.name ?? copyText("대회")}</FilterButton>)}
              </div>
              <div className="ml-auto flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--ui-surface-muted)] px-2.5 text-[13px] font-black tabular-nums text-[var(--ui-ink)] sm:bg-transparent sm:px-0 sm:text-sm">
                <Coins size={16} />
                {balance === null ? copyText("로그인") : `${balance.toLocaleString("ko-KR")} LP`}
              </div>
            </div>
          </section>

          <PredictionAdSlot hasContent={filteredMatches.length > 0} className="mt-4 xl:hidden" />
          {error ? <div className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-600"><Copy source={error} /></div> : null}

          <div className="mt-9 flex flex-col gap-10">
            {scrollTargetDateKey ? <ScheduleTodayScroll targetId={`${PREDICTION_DAY_SECTION_PREFIX}-${scrollTargetDateKey}`} /> : null}
            {groupedEntries.map(([date, dayMatches]) => (
              <section key={date} id={`${PREDICTION_DAY_SECTION_PREFIX}-${date}`} className="scroll-mt-20">
                <h2 className="mb-3 flex items-center gap-2 text-lg font-black text-[var(--ui-ink)]">
                  {dateLabel(dayMatches[0].matchDate, locale)}
                  {date === todayKey ? <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[13px] font-medium text-[var(--accent-foreground)]">{copyText("오늘")}</span> : null}
                </h2>
                <div className="flex flex-col gap-5">
                  {dayMatches.map((match) => {
                    const teamA = teamMap.get(match.teamAId);
                    const teamB = teamMap.get(match.teamBId);
                    // 종료 후에는 환불 정산을 포함한 최종 비율과 내 선택을 보존한다.
                    const completed = match.status === "completed";
                    const matchBets = bets.filter((item) => item.matchId === match.id && (completed || item.status !== "refunded"));
                    const myBet = currentUserId ? matchBets.find((item) => item.userId === currentUserId) : undefined;
                    const myVote = myBet?.teamId;
                    const market = predictionMarketForMatch(matchBets, match.id, match.teamAId, match.teamBId, completed, markets, initialBets);
                    const closed = new Date(match.matchDate).getTime() <= now || match.status !== "scheduled";
                    const cardStyle = {
                      "--prediction-team-left-color": teamColor(teamA),
                      "--prediction-team-right-color": teamColor(teamB),
                      ...(myVote ? {
                        "--prediction-team-color": teamColor(myVote === match.teamAId ? teamA : teamB),
                        "--prediction-selected-opacity": predictionSelectionOpacity(teamColor(myVote === match.teamAId ? teamA : teamB)),
                      } : {}),
                    } as React.CSSProperties;

                    return (
                      <article key={match.id}>
                        <div className="mb-2 flex items-center justify-between gap-3 px-1 text-sm font-bold">
                          <div className="flex min-w-0 items-center gap-2">
                            <time className="shrink-0 text-[var(--ui-ink)]">{timeLabel(match.matchDate)}</time>
                            <span className="hidden truncate text-[var(--ui-muted)] sm:inline">{tournamentMap.get(match.tournamentId)?.name ?? "LEAGUE"}</span>
                            {/* 팀이 정해지지 않은 경기는 프리뷰가 없어 링크를 내지 않는다. */}
                            {teamA && teamB ? (
                              <Link href={matchHref(match)} className={`-my-1.5 flex shrink-0 items-center gap-0.5 py-1.5 text-[13px] font-medium transition hover:text-[var(--ui-ink)] ${
                                // 예정 경기의 프리뷰만 포인트 색으로 강조한다. 라이트에서는 --accent가 흰 배경에 묻혀 진한 녹색을 쓴다.
                                completed ? "text-[var(--ui-muted)]" : "text-emerald-600 dark:text-[var(--accent)]"
                              }`}>
                                {completed ? copyText("경기 결과") : copyText("프리뷰")}<ChevronRight size={14} aria-hidden />
                              </Link>
                            ) : null}
                          </div>
                          <div className="flex shrink-0 items-center gap-3 text-[13px] text-[var(--ui-muted)]">
                            {myBet ? <MyBetStatus bet={myBet} /> : null}
                            <span className="flex items-center gap-1.5"><Clock3 size={13} />{copyText(deadlineLabel(match.matchDate, closed, now, locale))}</span>
                          </div>
                        </div>
                        <div
                          className={`prediction-match-card grid min-h-[76px] grid-cols-[minmax(0,1fr)_34px_minmax(0,1fr)] overflow-hidden rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface)] dark:bg-[var(--ui-surface-muted)] sm:grid-cols-[minmax(0,1fr)_48px_minmax(0,1fr)] xl:h-[76px] ${myVote === match.teamAId ? "prediction-match-card--selected-left" : myVote === match.teamBId ? "prediction-match-card--selected-right" : ""}`}
                          style={{ ...cardStyle, opacity: completed ? "var(--prediction-completed-opacity)" : undefined }}
                        >
                          <TeamChoice team={teamA} percent={market.teamAPercent} odds={market.teamAOdds} selected={myVote === match.teamAId} disabled={closed || isPending} onClick={() => openBetDialog(match, teamA)} />
                          <div className="grid place-items-center text-[13px] font-black text-[var(--ui-muted)] sm:text-sm">VS</div>
                          <TeamChoice team={teamB} percent={market.teamBPercent} odds={market.teamBOdds} selected={myVote === match.teamBId} disabled={closed || isPending} onClick={() => openBetDialog(match, teamB)} right />
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}

            {!filteredMatches.length ? (
              <KitschEmptyState character="flag" title={copyText("찍을 경기가 아직 없어요")} body="다른 주차나 대회를 선택하면 예측판이 다시 열려요." animated />
            ) : null}
          </div>
        </div>
        <div className="hidden w-full max-w-[300px] xl:sticky xl:top-[88px] xl:flex xl:flex-col xl:gap-4">
          <PredictionLeaderboard entries={leaderboard} />
          <PredictionAdSlot hasContent={filteredMatches.length > 0} />
        </div>
        {dialog ? (
          <BetAmountDialog
            dialog={dialog}
            balance={balance ?? 0}
            stake={stake}
            pending={isPending}
            error={error}
            onStakeChange={setStake}
            onClose={() => setDialog(null)}
            onSubmit={submitBet}
            onCancelBet={cancelBet}
          />
        ) : null}
      </div>
    </div>
  );
}

/** 정산이 끝난 내 예측은 사용한 LP 대신 결과와 손익을 보여준다. */
function MyBetStatus({ bet }: { bet: PredictionBet }) {
  const copyText = useCopy();
  const stake = bet.stake.toLocaleString("ko-KR");
  if (bet.status === "won") {
    const profit = Math.max(0, (bet.payout ?? bet.stake) - bet.stake);
    return <span className="font-medium text-emerald-600 dark:text-emerald-400">{copyText("적중 +")}{profit.toLocaleString("ko-KR")} LP</span>;
  }
  if (bet.status === "lost") return <span className="font-medium text-red-500 dark:text-red-400">{copyText("미적중 -")}{stake} LP</span>;
  if (bet.status === "refunded") return <span className="font-medium text-[var(--ui-muted)]">{copyText("환급")} {stake} LP</span>;
  return <span className="font-black text-[var(--ui-ink)]">{copyText("내 예측")} {stake} LP</span>;
}

function PredictionAdSlot({ className = "", hasContent }: { className?: string; hasContent: boolean }) {
  const enabled = process.env.NEXT_PUBLIC_ADSENSE_ENABLE_PREDICTIONS === "true";
  return <AdSlot enabled={enabled && hasContent} placement="prediction" format="rectangle" className={`h-[100px] xl:h-[250px] xl:max-w-[300px] ${className}`} />;
}

function FilterButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return <Button variant={active ? "neutral" : "secondary"} aria-pressed={active} onClick={onClick}>{children}</Button>;
}

function TeamChoice({ team, percent, odds, selected, disabled, onClick, right = false }: { team?: Team; percent: number; odds: number | null; selected: boolean; disabled: boolean; onClick: () => void; right?: boolean }) {
  const copyText = useCopy();
  const color = teamColor(team);
  const blackSelection = selected && isBlackPredictionColor(color);
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || !team}
      className={`prediction-match-choice ${blackSelection ? "prediction-match-choice--black" : ""} ${right ? "prediction-match-choice--right" : "prediction-match-choice--left"} relative flex min-w-0 items-center gap-1.5 px-2 py-0 text-left transition active:scale-[0.99] disabled:cursor-default disabled:active:scale-100 sm:gap-3 sm:px-5 xl:gap-3 ${right ? "flex-row-reverse text-right" : ""}`}
      style={{ "--prediction-choice-color": color } as React.CSSProperties}
      aria-pressed={selected}
      title={selected ? copyText("다시 누르면 선택을 바꿀 수 있어요") : undefined}
    >
      <span className={`prediction-match-choice__team flex min-w-0 flex-1 items-center gap-1.5 sm:gap-3 ${right ? "flex-row-reverse" : ""}`}>
        <TeamLogo team={team} size="h-7 w-7 sm:h-10 sm:w-10" plain themeAware darkSurface={blackSelection} />
        <span className={`flex min-w-0 items-baseline gap-1 ${right ? "flex-row-reverse" : ""}`}>
          <span className="min-w-0 truncate text-[15px] font-black text-[var(--ui-ink)] sm:text-xl">{team?.shortName ?? "TBD"}</span>
          <span className="hidden shrink-0 text-[13px] font-medium text-[var(--ui-muted)] sm:inline">{odds === null ? "1.00" : odds.toFixed(2)}<span className="text-[12px]">{copyText(" 배")}</span></span>
        </span>
      </span>
      <span className="shrink-0 text-[17px] font-black leading-none tabular-nums text-[var(--ui-ink)] sm:text-[26px]">
        {percent}<span className="ml-0.5 text-[12px] text-[var(--ui-muted)] sm:text-sm">%</span>
      </span>
    </button>
  );
}

function PredictionLeaderboard({ entries }: { entries: PredictionRanking[] }) {
  const copyText = useCopy();
  return (
    <aside aria-labelledby="prediction-ranking-title" className="overflow-hidden rounded-[var(--ui-card-radius)] border border-[var(--ui-border)] bg-[var(--ui-surface)]">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--ui-border)] px-4 py-3.5">
        <h2 id="prediction-ranking-title" className="home-section-title text-xl text-[var(--ui-ink)]">{copyText("예측 랭킹")}</h2>
        <span className="text-[13px] font-medium leading-5 text-[var(--ui-muted)]">{copyText("예측 수익")}</span>
      </div>
      <ol className="divide-y divide-[var(--ui-border)] px-4">
        {entries.map((entry) => (
          <li key={entry.userId} className="grid grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-2 py-3">
            <span className={`text-sm font-medium leading-5 tabular-nums ${entry.rank <= 3 ? "text-[var(--ui-ink)]" : "text-[var(--ui-muted)]"}`}>{entry.rank}</span>
            <span className="truncate text-[15px] font-bold leading-6 text-[var(--ui-text)]" title={entry.nickname}>{entry.nickname}</span>
            <span className={`text-sm font-medium leading-5 tabular-nums ${entry.profit > 0 ? "text-emerald-600 dark:text-emerald-400" : entry.profit < 0 ? "text-red-500 dark:text-red-400" : "text-[var(--ui-ink)]"}`}>{entry.profit > 0 ? "+" : ""}{entry.profit.toLocaleString("ko-KR")} LP</span>
          </li>
        ))}
      </ol>
      {!entries.length ? (
        <div className="px-4 py-6 text-center">
          <p className="text-[15px] font-bold leading-6 text-[var(--ui-ink)]">{copyText("랭킹 집계 중")}</p>
          <p className="mt-1.5 break-keep type-body text-[var(--ui-muted)]">{copyText("첫 예측 수익이 생기면 순위가 올라와요.")}</p>
        </div>
      ) : null}
    </aside>
  );
}

function BetAmountDialog({
  dialog,
  balance,
  stake,
  pending,
  error,
  onStakeChange,
  onClose,
  onSubmit,
  onCancelBet,
}: {
  dialog: BetDialog;
  balance: number;
  stake: string;
  pending: boolean;
  error: string | null;
  onStakeChange: (value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
  onCancelBet: () => void;
}) {
  const copyText = useCopy();
  const amount = Number(stake);
  const maxStake = predictionMaxStake(balance);
  const valid = Number.isSafeInteger(amount) && amount >= 100 && amount <= maxStake;
  const presets = [0.25, 0.5, 0.75, 1];

  return (
    <ControlledDialog open onClose={onClose} labelledBy="bet-dialog-title" panelClassName="sm:max-w-md">
        <DialogSheetHeader onClose={onClose} title={copyText("승부예측")} titleId="bet-dialog-title" />

        <div className={dialogBodyClassName}>
            {dialog.existingBet ? (
              <div className="rounded-xl bg-[var(--ui-surface-muted)] p-4">
                <p className="text-[13px] font-bold text-[var(--ui-ink)]">{copyText("이미 이 경기에")} {dialog.existingBet.stake.toLocaleString("ko-KR")} {copyText("LP를 사용했습니다.")}</p>
                <p className="mt-1 text-[12px] leading-[18px] text-[var(--ui-muted)]">{copyText("팀이나 금액을 바꾸려면 기존 예측을 취소한 뒤 다시 참여해 주세요.")}</p>
                <button type="button" onClick={onCancelBet} disabled={pending} className="mt-4 h-10 w-full rounded-lg bg-[var(--palette-tomato-butter-main)] text-[13px] font-black text-white transition hover:bg-[var(--palette-tomato-butter-hover)] disabled:opacity-50">{copyText("예측 취소하고 LP 환불")}</button>
              </div>
            ) : (
              <>
                <div className="flex items-end justify-between gap-3">
                  <label htmlFor="prediction-stake" className="text-[13px] font-bold text-[var(--ui-ink)]">{copyText("사용할 LP")}</label>
                  <span className="text-[12px] font-medium text-[var(--ui-muted)]">{copyText("1회 한도")} {maxStake.toLocaleString("ko-KR")} LP</span>
                </div>
                <div className="mt-2 flex h-14 items-center rounded-xl border border-[var(--ui-border)] px-4 focus-within:border-[var(--ui-ink)]">
                  <input id="prediction-stake" type="number" min={100} max={maxStake} step={100} value={stake} onChange={(event) => onStakeChange(event.target.value)} className="min-w-0 flex-1 bg-transparent text-sm font-medium tabular-nums text-[var(--ui-ink)] outline-none" />
                  <span className="text-[13px] font-black text-[var(--ui-muted)]">LP</span>
                </div>
                <div className="mt-3 grid grid-cols-4 gap-2">
                  {presets.map((ratio) => <button key={ratio} type="button" onClick={() => onStakeChange(String(Math.max(100, Math.floor((maxStake * ratio) / 100) * 100)))} className="h-9 rounded-lg bg-[var(--ui-surface-muted)] text-[12px] font-medium text-[var(--ui-text)] hover:opacity-80">{ratio === 1 ? copyText("최대") : `${ratio * 100}%`}</button>)}
                </div>
                <p className={`mt-3 text-[12px] font-medium leading-[18px] ${valid ? "text-[var(--ui-muted)]" : "text-red-500"}`}>{valid ? copyText("보유 {0} LP · 경기당 최대 20%, 상한 5,000 LP", [balance.toLocaleString("ko-KR")]) : copyText("100 LP 이상 {0} LP 이하로 입력해 주세요.", [maxStake.toLocaleString("ko-KR")])}</p>
                <button type="button" onClick={onSubmit} disabled={!valid || pending} className="mt-5 h-12 w-full rounded-xl bg-[var(--ui-ink)] text-[13px] font-black text-[var(--ui-surface)] transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40">{pending ? copyText("처리 중...") : copyText("{0} LP로 확정", [amount.toLocaleString("ko-KR")])}</button>
              </>
            )}
            {error ? <p className="mt-3 text-center text-[12px] font-medium text-red-500"><Copy source={error} /></p> : null}
        </div>
      </ControlledDialog>
  );
}
