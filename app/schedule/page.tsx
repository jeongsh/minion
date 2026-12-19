import { localizedMetadata } from "@/i18n/server";
import { getTranslations } from "next-intl/server";
import { createCopy } from "@/components/use-copy";
import { getLocale } from "next-intl/server";
import { Copy } from "@/components/i18n";
import { calendarMonthRange } from "@/lib/calendar/range";
import type { Metadata } from "next";
import { CalendarDays, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { EventFilterHeader } from "@/components/ui/event-filter-bar";
import { AdSlot } from "@/components/ui/ad-slot";
import { RailAdContent } from "@/components/ads/rail-ad-content";

import { HomeCalendar, type HomeCalendarMatch } from "@/components/domain/home-calendar";
import { ScheduleList } from "@/components/domain/schedule-list";
import { ScheduleWeekScroller } from "@/components/domain/schedule-week-scroller";
import { SpoilerToggleButton } from "@/components/domain/spoiler-toggle-button";
import { AdaptiveDialog } from "@/components/responsive/adaptive-dialog";
import { getCalendarEvents } from "@/lib/calendar/events";
import { getAllTeams, getMatchesByMonth, getStages, getTournaments } from "@/lib/data/lck";
import { tournamentTypeLabel } from "@/lib/match-display";
import { shouldUseWhiteLogoOnDark } from "@/lib/team-logos";
import { filterMatchesBySegment, parseSeasonSegment, segmentLabel } from "@/lib/tournament-filters";
import { isSupportedSeasonYear } from "@/lib/tournaments/season-2026";
import { dateKeyKST, formatTimeKST, getMonthKST, getYearKST, KST_TIMEZONE, matchHref } from "@/lib/view-data";

import { ScheduleFilters } from "./schedule-filters";

const metadata: Metadata = {
  title: "LCK 경기 일정과 결과, 경기별 프리뷰 | MINION",
  description: "LCK와 국제 대회 경기 일정과 결과를 월별로 확인하세요. 예정 경기는 맞대결 전적과 최근 흐름을 담은 프리뷰와 승부예측으로, 끝난 경기는 세트별 기록으로 이어집니다.",
};

export function generateMetadata() {
  return localizedMetadata(metadata);
}

function currentKSTMonthYear() {
  const now = new Date();
  return {
    month: Number(new Intl.DateTimeFormat("en-US", { timeZone: KST_TIMEZONE, month: "numeric" }).format(now)),
    year: Number(new Intl.DateTimeFormat("en-US", { timeZone: KST_TIMEZONE, year: "numeric" }).format(now)),
  };
}

function monthDates(year: number, month: number) {
  const weekdays = ["월", "화", "수", "목", "금", "토", "일"];
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Array.from({ length: lastDay }, (_, index) => {
    const day = index + 1;
    const date = new Date(Date.UTC(year, month - 1, day));
    return {
      key: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
      day,
      weekday: weekdays[(date.getUTCDay() + 6) % 7],
    };
  });
}

export default async function SchedulePage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; year?: string; segment?: string; team?: string }>;
}) {
  const copyText = createCopy(await getTranslations());
  const [params, locale] = await Promise.all([searchParams, getLocale()]);
  const defaults = currentKSTMonthYear();
  const requestedMonth = params.month ? Number(params.month) : Number.NaN;
  const activeMonth = Number.isInteger(requestedMonth) && requestedMonth >= 1 && requestedMonth <= 12
    ? requestedMonth
    : defaults.month;
  const activeSegment = parseSeasonSegment(params.segment);
  const activeTeam = params.team ?? "all";

  // activeYear가 시즌 목록(tournaments)에 의존하므로 먼저 조회해 연/월을 확정한 뒤,
  // 전체 매치를 받지 않고 해당 월 범위만 조회한다.
  const tournaments = await getTournaments();
  const requestedYear = params.year ? Number(params.year) : Number.NaN;
  const tournamentYears = tournaments.map((item) => item.season).filter(isSupportedSeasonYear);
  const yearCandidates = isSupportedSeasonYear(defaults.year) ? [...tournamentYears, defaults.year] : tournamentYears;
  const years = Array.from(new Set(yearCandidates)).sort((a, b) => b - a);
  const activeYear = years.includes(requestedYear) ? requestedYear : (years.includes(defaults.year) ? defaults.year : (years[0] ?? defaults.year));
  const monthTitle = new Intl.DateTimeFormat(locale, { timeZone: "UTC", year: "numeric", month: "long" }).format(new Date(Date.UTC(activeYear, activeMonth - 1, 1)));

  const [matches, teams, stages, calendarEvents] = await Promise.all([
    getMatchesByMonth(activeYear, activeMonth),
    getAllTeams(),
    getStages(),
    getCalendarEvents({ includePastOneTime: true, dateRange: calendarMonthRange(`${activeYear}-${String(activeMonth).padStart(2,"0")}`).eventRange }),
  ]);
  const selectedTeam = teams.find((team) => team.id === activeTeam);
  const filteredCalendarEvents = selectedTeam
    ? calendarEvents.filter((event) => event.teamId === selectedTeam.id)
    : calendarEvents;
  const filtered = filterMatchesBySegment(matches, tournaments, activeSegment, activeYear)
    .filter((match) => getYearKST(match.matchDate) === activeYear && getMonthKST(match.matchDate) === activeMonth && (!selectedTeam || match.teamAId === selectedTeam.id || match.teamBId === selectedTeam.id))
    .sort((a, b) => new Date(a.matchDate).getTime() - new Date(b.matchDate).getTime());
  const teamMap = new Map(teams.map((team) => [team.id, team]));
  const tournamentMap = new Map(tournaments.map((tournament) => [tournament.id, tournament]));
  const activeMonthDates = monthDates(activeYear, activeMonth);
  const todayKey = dateKeyKST(new Date());
  const availableDateKeys = Array.from(new Set(filtered.map((match) => dateKeyKST(match.matchDate))));
  const calendarMatches: HomeCalendarMatch[] = filtered.map((match) => {
    const teamA = teamMap.get(match.teamAId);
    const teamB = teamMap.get(match.teamBId);
    return {
      id: match.id,
      dateKey: dateKeyKST(match.matchDate),
      href: matchHref(match),
      time: formatTimeKST(match.matchDate),
      league: tournamentTypeLabel(tournamentMap.get(match.tournamentId)),
      teamAName: teamA?.shortName || teamA?.name || "TBD",
      teamBName: teamB?.shortName || teamB?.name || "TBD",
      teamALogoUrl: teamA?.logoUrl ?? null,
      teamBLogoUrl: teamB?.logoUrl ?? null,
      teamALogoDarkUrl: shouldUseWhiteLogoOnDark(teamA) ? teamA?.logoWhiteUrl : null,
      teamBLogoDarkUrl: shouldUseWhiteLogoOnDark(teamB) ? teamB?.logoWhiteUrl : null,
    };
  });
  return (
    <main className="schedule-page text-[var(--ui-text)]">
      <RailAdContent enabled={filtered.length > 0} />
      <h1 className="sr-only"><Copy source={"경기 일정"} /></h1>
      <EventFilterHeader
        actions={
          <>
            <SpoilerToggleButton className="inline-flex h-10 items-center gap-1.5 rounded-lg px-2 text-[13px] font-medium text-[var(--ui-text)] hover:bg-[var(--ui-card-hover)]" />
            <Link href="/schedule" className="inline-flex h-10 items-center px-1 text-[13px] font-medium text-[var(--ui-muted)] hover:text-[var(--ui-ink)]"><Copy source={"초기화"} /></Link>
          </>
        }
      >
        <Suspense fallback={null}>
          <ScheduleFilters activeYear={activeYear} activeMonth={activeMonth} activeSegment={activeSegment} activeTeam={activeTeam} years={years} teams={teams} />
        </Suspense>
      </EventFilterHeader>
      <div className="schedule-mobile-sticky sticky z-30 border-b border-[var(--ui-border)] bg-[var(--page-background)] lg:hidden">
        <div className="layout-wide py-2">
          <ScheduleWeekScroller dates={activeMonthDates} todayKey={todayKey} availableDateKeys={availableDateKeys} />
        </div>
      </div>
      <div className="fixed bottom-[calc(3.25rem+env(safe-area-inset-bottom)+18px)] right-4 z-40 flex gap-2 md:bottom-6 lg:hidden">
        <AdaptiveDialog
          title={locale === "ko" ? monthTitle + " 캘린더" : monthTitle}
          trigger={<><CalendarDays size={20} /><span className="sr-only"><Copy source={"캘린더 열기"} /></span></>}
          triggerClassName="grid h-12 w-12 place-items-center rounded-full border border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-ink)] shadow-[0_12px_34px_rgba(15,23,42,0.18)] transition-colors hover:bg-[var(--ui-card-hover)]"
        >
          <HomeCalendar
            teamId={selectedTeam?.id}
            initialMonthKey={`${activeYear}-${String(activeMonth).padStart(2, "0")}`}
            matches={calendarMatches}
            events={filteredCalendarEvents}
          />
        </AdaptiveDialog>
        <AdaptiveDialog title={copyText("일정 필터")} trigger={<SlidersHorizontal size={20} />} triggerAriaLabel={copyText("필터 열기")} triggerClassName="grid h-12 w-12 place-items-center rounded-full border border-[var(--ui-border)] bg-[var(--ui-ink)] text-[var(--ui-surface)] shadow-[0_12px_34px_rgba(15,23,42,0.22)] transition-opacity hover:opacity-90">
          <Suspense fallback={null}><ScheduleFilters activeYear={activeYear} activeMonth={activeMonth} activeSegment={activeSegment} activeTeam={activeTeam} years={years} teams={teams} layout="sheet" /></Suspense>
          <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-card-bg)] px-3 py-2.5"><span className="text-sm font-medium text-[var(--ui-ink)]"><Copy source={"경기 결과 스포방지"} /></span><SpoilerToggleButton /></div>
          <Link href="/schedule" className="mt-4 flex min-h-11 items-center justify-center rounded-lg bg-[var(--ui-ink)] px-3 text-[13px] font-medium text-[var(--ui-surface)]"><Copy source={"필터 초기화"} /></Link>
        </AdaptiveDialog>
      </div>
      <div className="layout-wide">
        <AdSlot enabled={filtered.length > 0} placement="horizontal" className="mt-6 h-[60px] xl:h-[90px]" />
        <div className="mt-7 lg:mt-6"><ScheduleList matches={filtered} teams={teams} tournaments={tournaments} stages={stages} emptyMessage={locale === "ko" ? `${activeYear}년 ${activeMonth}월 ${segmentLabel(activeSegment, activeYear)} 조건에 해당하는 경기가 없습니다.` : [monthTitle, activeSegment === "all" ? "" : segmentLabel(activeSegment, activeYear)].filter(Boolean).join(" ")} /></div>
        <AdSlot enabled={filtered.length > 0} placement="horizontal" className="my-6 h-[60px] xl:h-[90px]" />
      </div>
    </main>
  );
}
