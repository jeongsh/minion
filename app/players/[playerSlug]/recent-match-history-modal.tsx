"use client";

import { useLocale } from "next-intl";

import { Copy, useCopy } from "@/components/i18n";
import { ChevronDown, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { loadPlayerHistory } from "./history-actions";
import { PlayerStatTable } from "@/components/domain/player-stat-table";
import { ControlledDialog, dialogBodyClassName, DialogSheetHeader } from "@/components/responsive/adaptive-dialog";
import { DEFAULT_DDRAGON_VERSION, ddragonVersionFromPatch } from "@/lib/ddragon";
import { formatFanRating } from "@/lib/fan-rating-display";
import type { RuneCatalog } from "@/lib/runes";
import type { GameSpell } from "@/lib/spells";
import type { FanRating, Match, Player, PlayerStatLine, SetResult, Team } from "@/lib/types";
import { teamLabel } from "@/lib/view-data";

type ChampionLike = {
  id: string;
  slug: string;
  name: string;
  imageUrl?: string;
  ddragonId?: string;
};

type EnrichedLine = PlayerStatLine & {
  match: Match;
  set: SetResult;
  stats: {
    kda: number;
    dpm: number;
    csm: number;
  };
};

export type RecentMatchRow = {
  match: Match;
  lines: EnrichedLine[];
  ratings: Pick<FanRating, "setId" | "rating">[];
  fanPog: boolean;
  officialPomName: string;
};

function compactDate(value: string | null | undefined, locale: string) {
  if (!value) return "-";
  return new Intl.DateTimeFormat(locale, {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

function matchScore(match: Match, teamId: string) {
  if (match.teamAScore == null || match.teamBScore == null) return match.status;
  return match.teamAId === teamId
    ? `${match.teamAScore}:${match.teamBScore}`
    : `${match.teamBScore}:${match.teamAScore}`;
}

function matchResultForPlayer(match: Match, teamId: string, t: ReturnType<typeof useCopy>) {
  if (!match.winnerTeamId) return match.status;
  return t(match.winnerTeamId === teamId ? "승리 {0}" : "패배 {0}", [matchScore(match, teamId)]);
}

function opponentId(match: Match, teamId: string) {
  return match.teamAId === teamId ? match.teamBId : match.teamAId;
}

export function RecentMatchSetRows({
  player,
  teams,
  match,
  lines,
  champions,
  ratings,
  fanPog,
  officialPomName,
  spellsByVersion,
  runeCatalogByVersion,
  variant = "card",
}: {
  player: Player;
  teams: Team[];
  match: Match;
  lines: EnrichedLine[];
  champions: ChampionLike[];
  ratings: Pick<FanRating, "setId" | "rating">[];
  fanPog: boolean;
  officialPomName: string;
  spellsByVersion: Record<string, GameSpell[]>;
  runeCatalogByVersion: Record<string, RuneCatalog>;
  variant?: "card" | "embedded";
}) {
  const locale = useLocale();
  const copyText = useCopy();
  const playerTeamId = lines[0]?.teamId ?? player.teamId;
  const opponent = teamLabel(teams, opponentId(match, playerTeamId));
  const playerTeam = teamLabel(teams, playerTeamId);
  const tableRows = lines.map((line) => {
    const champion = champions.find((item) => item.id === line.championId);
    const rating = ratings.find((item) => item.setId === line.setId);
    const itemVersion = ddragonVersionFromPatch(line.set.patch);
    const spells = spellsByVersion[itemVersion] ?? spellsByVersion[DEFAULT_DDRAGON_VERSION] ?? [];
    const runeCatalog = runeCatalogByVersion[itemVersion] ?? runeCatalogByVersion[DEFAULT_DDRAGON_VERSION] ?? {
      keystones: [],
      trees: [],
    };

    return {
      id: line.setId,
      champion,
      primaryLabel: copyText("{0}세트", [line.set.setNumber]),
      secondaryLabel: (
        <>
          {copyText("champion:" + (champion?.name ?? "-"))}
          <span className="hidden sm:inline"> {copyText("· 평점")} {formatFanRating(rating?.rating)}</span>
        </>
      ),
      championLevel: line.championLevel,
      spellIds: line.spellIds,
      runeIds: line.runeIds,
      itemIds: line.itemIds,
      roleBoundItem: line.roleBoundItem,
      kills: line.kills,
      deaths: line.deaths,
      assists: line.assists,
      damage: line.damageToChampions,
      visionScore: line.visionScore,
      cs: line.cs,
      gold: line.gold,
      kda: line.stats.kda,
      dpm: line.stats.dpm,
      csm: line.stats.csm,
      version: itemVersion,
      spells,
      runeCatalog,
      accent: line.set.blueTeamId === line.teamId ? ("blue" as const) : ("red" as const),
    };
  });

  const matchHeader = variant === "embedded" ? null : (
    <div className="grid gap-3 border-b border-[var(--ui-border)] bg-[var(--ui-card-bg)] px-4 py-3 text-sm text-[var(--ui-ink)] [&>*:first-child]:block [&>*]:hidden min-[1024px]:grid-cols-[1fr_auto_auto_auto] min-[1024px]:items-center min-[1024px]:[&>*:first-child]:hidden min-[1024px]:[&>*]:block">
      <div className="font-black min-[1024px]:hidden">{playerTeam} vs {opponent}</div>
      <div className="hidden min-[1024px]:block">
        <p className="font-semibold">{compactDate(match.matchDate, locale)} · vs {opponent}</p>
        <p className="mt-1 text-xs text-[var(--ui-muted)]">{match.name}</p>
      </div>
      <div><span className="text-[var(--ui-muted)]">{copyText("매치 결과")} </span><strong>{matchResultForPlayer(match, playerTeamId, copyText)}</strong></div>
      <div><span className="text-[var(--ui-muted)]">{copyText("팬 POG")} </span><strong>{fanPog ? copyText("선정") : "-"}</strong></div>
      <div><span className="text-[var(--ui-muted)]">{copyText("공식 POM")} </span><strong>{officialPomName}</strong></div>
    </div>
  );

  return (
    <article className="min-w-0 overflow-hidden rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)]">
      {matchHeader}

      {tableRows.length === 0 ? (
        <div className={variant === "embedded" ? "py-4 text-sm text-[var(--ui-muted)]" : "px-4 py-4 text-sm text-[var(--ui-muted)]"}>{copyText("이 매치에 연결된 선수 세트 기록이 없습니다.")}</div>
      ) : (
        <PlayerStatTable
          framed={false}
          groups={[
            {
              id: match.id,
              label: variant === "embedded" ? compactDate(match.matchDate, locale) : player.name,
              team: variant === "embedded" ? undefined : teams.find((team) => team.id === playerTeamId),
              won: variant === "embedded" ? false : match.winnerTeamId === playerTeamId,
              rows: tableRows,
            },
          ]}
        />
      )}
    </article>
  );
}

export function RecentMatchHistoryModal({
  player,
  teams,
  season,
  segment,
  champions,
}: {
  player: Player;
  teams: Team[];
  season: number;
  segment: string;
  champions: ChampionLike[];
}) {
  const copyText = useCopy();
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState<Awaited<ReturnType<typeof loadPlayerHistory>>>({ rows: [], nextCursor: null, spellsByVersion: {}, runeCatalogByVersion: {} });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const versionRef = useRef(0);
  const busy = useRef(false);
  const visibleRows = page.rows;
  const hasMore = Boolean(page.nextCursor);
  const spellsByVersion = page.spellsByVersion;
  const runeCatalogByVersion = page.runeCatalogByVersion;
  async function load(append: boolean) {
    if (append && busy.current) return;
    const version = ++versionRef.current;
    busy.current = true;
    setLoading(true);
    setError(null);
    try {
      const next = await loadPlayerHistory(player.slug, segment, append && page.nextCursor ? JSON.stringify(page.nextCursor) : null, season);
      if (version !== versionRef.current) return;
      setPage(current => append ? { ...next, rows: [...current.rows, ...next.rows.filter(row => !current.rows.some(old => old.match.id === row.match.id))], spellsByVersion: { ...current.spellsByVersion, ...next.spellsByVersion }, runeCatalogByVersion: { ...current.runeCatalogByVersion, ...next.runeCatalogByVersion } } : next);
    } catch (caught) {
      if (version === versionRef.current) setError(caught instanceof Error ? caught.message : "경기 기록을 불러오지 못했습니다.");
    } finally {
      if (version === versionRef.current) { busy.current = false; setLoading(false); }
    }
  }
  useEffect(() => () => { versionRef.current++; }, []);

  useEffect(() => {
    if (!open || !hasMore || loading || error) return;
    const root = scrollRef.current;
    const sentinel = sentinelRef.current;
    if (!root || !sentinel) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          observer.disconnect();
          void load(true);
        }
      },
      { root, rootMargin: "120px 0px" },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasMore, loading, open, page.nextCursor, error]);

  return (
    <>
      <button
        type="button"
        onClick={() => {
              setOpen(true);
          void load(false);
        }}
        className="rounded-full bg-[var(--ui-ink)] px-4 py-2 text-sm font-semibold text-[var(--ui-surface)] transition-opacity hover:opacity-90"
      >
        {copyText("전체 기록 보기")}
      </button>

      <ControlledDialog open={open} onClose={() => setOpen(false)} ariaLabel={copyText("최근 경기 기록")} panelClassName="sm:max-w-7xl text-[var(--ui-ink)]">
            <DialogSheetHeader onClose={() => setOpen(false)} title={copyText("최근 경기 기록")} />

            <div
              ref={scrollRef}
              className={dialogBodyClassName}
            >
              {loading && visibleRows.length === 0 ? <p className="p-5 text-sm text-[var(--ui-muted)]">{copyText("불러오는 중")}</p> : visibleRows.length === 0 ? (
                <div className="rounded-xl bg-[var(--ui-card-bg)] p-5 text-sm text-[var(--ui-muted)]">
                  {copyText("경기 기록이 없습니다.")}
                </div>
              ) : (
                <div className="grid gap-3 sm:gap-4">
                  {visibleRows.map((row) => (
                    <div key={row.match.id}>
                      <RecentMatchSetRows
                        player={player}
                        teams={teams}
                        match={row.match}
                        lines={row.lines}
                        champions={champions}
                        ratings={row.ratings}
                        fanPog={row.fanPog}
                        officialPomName={row.officialPomName}
                        spellsByVersion={spellsByVersion}
                        runeCatalogByVersion={runeCatalogByVersion}
                        variant="embedded"
                      />
                    </div>
                  ))}
                  {hasMore ? (
                    <div ref={sentinelRef} className="flex min-h-11 items-center justify-center gap-1.5 text-xs font-medium text-[var(--ui-muted)]" aria-live="polite">
                      {loading ? (
                        <><LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />{copyText("불러오는 중")}</>
                      ) : (
                        <><ChevronDown aria-hidden="true" className="h-4 w-4" />{copyText("아래로 스크롤해 더 보기")}</>
                      )}
                    </div>
                  ) : null}
                </div>
              )}
              {error ? <button type="button" onClick={() => void load(Boolean(page.nextCursor))} className="p-3 text-sm"><Copy source={error} /> {copyText("다시 시도")}</button> : null}
            </div>
      </ControlledDialog>
    </>
  );
}
