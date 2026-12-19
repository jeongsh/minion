"use client";
import { MatchDateTime } from "@/components/domain/match-time";

// import { useState } from "react";
import { Copy, useCopy } from "@/components/i18n";
import Link from "next/link";
import { SectionHeading } from "@/components/ui/section-heading";
import { TeamLogo } from "@/components/ui/team-logo";
import { DataTable, rankColumn } from "@/components/ui/data-table";
import type { Match, Stage, Team } from "@/lib/types";
import type { HomeTournamentOverview as Overview } from "@/lib/tournaments/home-overview";
import { formatBracketColumnLabel } from "@/lib/tournaments/bracket";
import { formatWorldsStageLabel } from "@/lib/tournaments/worlds";
import { matchHref } from "@/lib/view-data";

import { summarizeHomeBracket } from "@/lib/tournaments/home-overview";

function MatchSummary({ match, stage, teamMap, worlds }: { match: Match; stage: Stage; teamMap: Map<string, Team>; worlds: boolean }) {
  const copyText = useCopy();
  return (
    <Link href={matchHref(match)} className="block min-w-0 rounded-lg px-3 py-2.5 transition-colors hover:bg-[var(--ui-card-hover)]">
      <div className="mb-2 flex min-w-0 items-center justify-between gap-2 text-[13px] font-medium text-[var(--ui-muted)]">
        <span className="truncate">{copyText(worlds ? formatWorldsStageLabel(formatBracketColumnLabel(stage.name)) : formatBracketColumnLabel(stage.name))}</span>
        <span className="shrink-0">{match.status === "live" ? copyText("진행 중") : <MatchDateTime value={match.matchDate} />}</span>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
        <span className="flex min-w-0 items-center gap-2"><TeamLogo team={teamMap.get(match.teamAId)} themeAware plain size="size-6" /><span className="truncate text-[15px] font-bold">{teamMap.get(match.teamAId)?.shortName ?? "TBD"}</span></span>
        <span className="text-base font-bold tabular-nums">{match.status === "scheduled" ? "vs" : `${match.teamAScore ?? "–"} : ${match.teamBScore ?? "–"}`}</span>
        <span className="flex min-w-0 items-center justify-end gap-2"><span className="truncate text-[15px] font-bold">{teamMap.get(match.teamBId)?.shortName ?? "TBD"}</span><TeamLogo team={teamMap.get(match.teamBId)} themeAware plain size="size-6" /></span>
      </div>
    </Link>
  );
}

export type HomeTournamentOption = { key: string; label: string; name: string; overview: Overview };

export function HomeTournamentOverview({ overview: initialOverview, options, teams }: { overview: Overview; options: HomeTournamentOption[]; teams: Team[] }) {
  const copyText = useCopy();
  // 임시 대회 탭 복원 시 상태와 titleAccessory를 함께 활성화한다.
  // const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const selectedKey: string | null = null;
  const selected = options.find((option) => option.key === selectedKey)
    ?? options.find((option) => option.name === initialOverview?.name);
  const overview = selected ? selected.overview : initialOverview;
  const teamMap = new Map(teams.map((team) => [team.id, team]));
  const summary = summarizeHomeBracket(overview?.columns ?? []);
  const standingColumns = overview?.groups.length === 1
    ? [0, 1].map((column) => ({ ...overview.groups[0], title: "", rows: overview.groups[0].rows.slice(column * 5, (column + 1) * 5) })).filter((group) => group.rows.length > 0)
    : overview?.groups.slice(0, 2).map((group) => ({ ...group, rows: group.rows.slice(0, 5) })) ?? [];
  const champion = summary.final?.match.winnerTeamId ? teamMap.get(summary.final.match.winnerTeamId) : undefined;
  return (
    <>
      <SectionHeading
        href={overview?.href ?? (selected ? `/tournaments/${selected.key}?year=${selected.name.slice(0, 4)}` : "/tournaments")}
        className="min-h-8 flex-wrap items-center sm:h-8 sm:flex-nowrap [&>h2]:shrink-0"
        titleAccessory={
          /* 임시 대회 전환 탭
          <div className="order-3 flex w-full min-w-0 gap-1 overflow-x-auto sm:order-none sm:w-auto sm:flex-1" aria-label="홈 대회 선택">
            {options.map((option) => <button key={option.key} type="button" aria-pressed={selected?.key === option.key} onClick={() => setSelectedKey(option.key)} className={`shrink-0 rounded-md px-2 py-1 text-[13px] font-medium transition-colors ${selected?.key === option.key ? "bg-[var(--ui-ink)] text-[var(--ui-surface)]" : "text-[var(--ui-muted)] hover:bg-[var(--ui-card-hover)]"}`}>{copyText(option.label)}</button>)}
          </div>
          */ null
        }
      >{selected?.name ?? overview?.name ?? copyText("최근 대회")}</SectionHeading>
      {!overview ? <p className="rounded-xl bg-[var(--ui-card-bg)] p-5 type-body text-[var(--ui-muted)] xl:min-h-[282px] xl:flex-1">{copyText("등록된 대회 현황이 없습니다.")}</p> : (
        <div className="flex min-w-0 flex-col rounded-2xl bg-[var(--ui-card-bg)] p-3 sm:p-4 xl:min-h-[282px] xl:flex-1">
          {overview.groups.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {standingColumns.map((group) => (
                <div key={group.rows[0]?.team.id ?? group.title} className="min-w-0">
                  {group.title ? <h3 className="mb-2 text-lg font-bold"><Copy source={group.title} /></h3> : null}
                  <DataTable
                    compact
                    rows={group.rows}
                    getRowHref={(row) => `/teams?team=${encodeURIComponent(row.team.fanSiteHost || row.team.slug)}`}
                    columns={[
                      rankColumn(),
                      { key: "team", label: "팀", render: (row) => <span className="flex items-center gap-2 whitespace-nowrap font-medium"><TeamLogo team={row.team} themeAware plain size="size-6" />{row.team.shortName}</span> },
                      { key: "record", label: "승패", align: "center", cellClassName: "whitespace-nowrap", render: (row) => copyText("{0}승 {1}패", [row.matchWins, row.matchLosses]) },
                      { key: "diff", label: "득실차", align: "center", render: (row) => `${row.setDiff > 0 ? "+" : ""}${row.setDiff}` },
                    ]}
                  />
                </div>
              ))}
            </div>
          ) : summary.final ? (
            <div className="grid flex-1 items-center gap-4 sm:min-h-[220px] sm:grid-cols-2">
              <div className="flex items-center justify-center gap-4 py-5">
                <TeamLogo team={champion} themeAware plain size="size-16" />
                <div><p className="mb-1 text-[13px] font-medium text-[var(--ui-muted)]">{champion ? copyText("우승") : copyText("결승 종료")}</p><p className="text-2xl font-bold">{champion?.shortName ?? copyText("결과 확인 중")}</p></div>
              </div>
              <div className="rounded-xl bg-[var(--ui-surface)]"><MatchSummary {...summary.final} teamMap={teamMap} worlds={overview.href.startsWith("/tournaments/worlds?")} /></div>
            </div>
          ) : overview.columns.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {summary.panels.map((panel) => (
                <div key={panel.title} className="min-w-0">
                  <h3 className="mb-2 text-sm font-medium text-[var(--ui-muted)]"><Copy source={panel.title} /></h3>
                  <div className="min-h-[220px] rounded-xl bg-[var(--ui-surface)]">
                    {panel.entries.length > 0 ? panel.entries.map((entry) => <MatchSummary key={entry.match.id} {...entry} teamMap={teamMap} worlds={overview.href.startsWith("/tournaments/worlds?")} />)
                      : <p className="px-3 py-5 type-body text-[var(--ui-muted)]">{panel.title === "최근 결과" ? copyText("아직 종료된 경기가 없습니다.") : copyText("등록된 경기가 없습니다.")}</p>}
                  </div>
                </div>
              ))}
            </div>
          ) : <p className="py-6 type-body text-[var(--ui-muted)]">{copyText("아직 공개된 대진표가 없습니다.")}</p>}
        </div>
      )}
    </>
  );
}
