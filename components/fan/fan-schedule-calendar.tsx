"use client";

import { calendarEventTitle } from "@/components/domain/calendar-event-title";
import { useLocale } from "next-intl";

import { useCopy } from "@/components/i18n";
import Link from "next/link";
import { ControlledDialog, dialogBodyClassName, DialogSheetHeader } from "@/components/responsive/adaptive-dialog";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";

import type { CalendarEvent, CalendarEventType } from "@/lib/calendar/events";
import { CALENDAR_EVENT_COLORS } from "@/lib/calendar/theme";
import { useCalendarMonth } from "@/components/fan/use-calendar-month";
import { AdSlot } from "@/components/ui/ad-slot";

export type FanScheduleMatch = {
  id: string;
  dateKey: string;
  href: string;
  time: string;
  opponentName: string;
  opponentLogoUrl: string | null;
  opponentLogoDarkUrl?: string | null;
};

type CalendarItem =
  | { kind: "match"; match: FanScheduleMatch }
  | { kind: "event"; event: CalendarEvent };

type CalendarItemType = "match" | CalendarEventType;

const ITEM_META: Record<CalendarItemType, { color: string; emoji: string }> = {
  match: { color: "#00a66f", emoji: "🎮" },
  birthday: { color: CALENDAR_EVENT_COLORS.birthday, emoji: "🎂" },
  debut: { color: CALENDAR_EVENT_COLORS.debut, emoji: "🎉" },
  championship: { color: CALENDAR_EVENT_COLORS.championship, emoji: "🏆" },
  custom: { color: "#f97316", emoji: "📅" },
};

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const DESKTOP_ITEM_LIMIT = 3;

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function monthDay(date: Date) {
  return dateKey(date).slice(5);
}

function dateFromKey(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function monthFromKey(value: string) {
  const [year, month] = value.split("-").map(Number);
  return new Date(year, month - 1, 1);
}

function calendarWeeks(month: Date) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const start = new Date(first);
  start.setDate(first.getDate() - first.getDay());

  return Array.from({ length: 6 }, (_, weekIndex) =>
    Array.from({ length: 7 }, (_, dayIndex) => {
      const day = new Date(start);
      day.setDate(start.getDate() + weekIndex * 7 + dayIndex);
      return day;
    }),
  );
}

function itemTime(item: CalendarItem) {
  if (item.kind === "match") return item.match.time;
  return item.event.eventTime ?? "99:99";
}

function itemTitle(item: CalendarItem) {
  if (item.kind === "match") return item.match.opponentName;
  return item.event.title;
}

function itemSort(a: CalendarItem, b: CalendarItem) {
  return itemTime(a).localeCompare(itemTime(b)) || itemTitle(a).localeCompare(itemTitle(b), "ko");
}

function OpponentLogo({ match, mini = false }: { match: FanScheduleMatch; mini?: boolean }) {
  const sizeClass = mini ? "h-4 w-4" : "h-6 w-6";

  return (
    <span className="shrink-0" aria-hidden="true">
      {match.opponentLogoUrl ? (
        <span className={`relative block overflow-hidden rounded-full border border-[var(--ui-border)] bg-white ${match.opponentLogoDarkUrl ? "dark:bg-transparent" : ""} ${sizeClass}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={match.opponentLogoUrl}
            alt=""
            className={`h-full w-full object-contain ${match.opponentLogoDarkUrl ? "dark:hidden" : ""}`}
          />
          {match.opponentLogoDarkUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={match.opponentLogoDarkUrl} alt="" className="hidden h-full w-full object-contain dark:block" />
          ) : null}
        </span>
      ) : null}
    </span>
  );
}

function EventIcon({ event, large = false, mini = false }: { event: CalendarEvent; large?: boolean; mini?: boolean }) {
  const meta = ITEM_META[event.type];
  const sizeClass = large ? "h-8 w-8 text-[14px]" : mini ? "h-4 w-4 text-[13px]" : "h-6 w-6 text-[13px]";

  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden rounded-full ${sizeClass}`}
      style={{ background: `${meta.color}1f` }}
      aria-hidden="true"
    >
      {event.playerImageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={event.playerImageUrl} alt="" className="h-full w-full object-cover object-top" />
      ) : (
        meta.emoji
      )}
    </span>
  );
}

function MobileCalendarPreview({ item, outside }: { item: CalendarItem; outside: boolean }) {
  const copyText = useCopy();
  return (
    <span className="flex min-w-0 w-full items-center gap-0.5">
      {item.kind === "match" ? (
        <OpponentLogo match={item.match} mini />
      ) : item.event.playerImageUrl ? (
        <EventIcon event={item.event} mini />
      ) : (
        <span
          className="h-1.5 w-1.5 shrink-0 rounded-full"
          style={{ background: ITEM_META[item.event.type].color }}
          aria-hidden="true"
        />
      )}
      <span className={`min-w-0 flex-1 truncate text-left text-[12px] font-normal leading-4 text-[var(--ui-muted)] ${outside ? "opacity-45" : ""}`}>
        {item.kind === "match" ? itemTitle(item) : calendarEventTitle(item.event, copyText)}
      </span>
    </span>
  );
}

function DesktopCalendarItem({ item, outside }: { item: CalendarItem; outside: boolean }) {
  const copyText = useCopy();
  const content = (
    <>
      {item.kind === "match" ? (
        <OpponentLogo match={item.match} />
      ) : (
        <EventIcon event={item.event} />
      )}
      <span className={`min-w-0 flex-1 truncate text-[13px] font-medium text-[var(--ui-ink)] ${outside ? "opacity-45" : ""}`}>
        {item.kind === "match" ? itemTitle(item) : calendarEventTitle(item.event, copyText)}
      </span>
      <span className={`shrink-0 text-[12px] font-normal tabular-nums text-[var(--ui-muted)] ${outside ? "opacity-45" : ""}`}>
        {itemTime(item) === "99:99" ? "" : itemTime(item)}
      </span>
    </>
  );
  const className = `flex min-h-8 w-full items-center gap-0.5 rounded-lg border border-transparent px-0.5 py-1 text-left transition-colors hover:border-[var(--ui-border)] hover:bg-[var(--ui-card-hover)] ${outside ? "bg-transparent" : "bg-[var(--ui-card-bg)]"}`;

  if (item.kind === "match") {
    return (
      <Link href={item.match.href} className={className} aria-label={copyText("{0}, {1} 경기 상세", [itemTitle(item), item.match.time])}>
        {content}
      </Link>
    );
  }

  if (item.event.sourceUrl) {
    return (
      <a
        href={item.event.sourceUrl}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className={className}
        aria-label={copyText("{0} 출처 열기", [calendarEventTitle(item.event, copyText)])}
      >
        {content}
      </a>
    );
  }

  return <span className={className}>{content}</span>;
}

function MobileCalendarPopup({
  dateKeyValue,
  items,
  onClose,
}: {
  dateKeyValue: string;
  items: CalendarItem[];
  onClose: () => void;
}) {
  const copyText = useCopy();
  const locale = useLocale();
  const selectedDate = dateFromKey(dateKeyValue);
  const title = selectedDate.toLocaleDateString(locale, { month: "long", day: "numeric" });

  return (
    <ControlledDialog open onClose={onClose} ariaLabel={copyText("{0} 일정", [title])} panelClassName="sm:max-w-[420px]" backdropClassName="lg:hidden">
      <DialogSheetHeader onClose={onClose} title={title} />
      <div className={dialogBodyClassName}>
        <div className="flex flex-col gap-1.5">
          {items.map((item) => {
            if (item.kind === "match") {
              return (
                <Link
                  key={`popup-match-${item.match.id}`}
                  href={item.match.href}
                  className="flex items-center gap-2.5 rounded-xl bg-[var(--ui-card-bg)] px-3 py-2.5 transition-colors hover:bg-[var(--ui-card-hover)]"
                >
                  <OpponentLogo match={item.match} />
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-[var(--ui-ink)]">
                    {item.match.opponentName}
                  </span>
                  <span className="shrink-0 text-[13px] font-medium tabular-nums text-[var(--ui-muted)]">
                    {item.match.time}
                  </span>
                </Link>
              );
            }

            const meta = ITEM_META[item.event.type];
            const content = (
              <span className="flex items-center gap-2.5 rounded-xl bg-[var(--ui-card-bg)] px-3 py-2">
                <EventIcon event={item.event} large />
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-[var(--ui-ink)]">
                  {calendarEventTitle(item.event, copyText)}
                </span>
                <span className="shrink-0 text-[13px] font-medium" style={{ color: meta.color }}>
                  {item.event.eventTime ?? copyText("종일")}
                </span>
              </span>
            );

            return item.event.sourceUrl ? (
              <a
                key={`popup-${item.event.key}`}
                href={item.event.sourceUrl}
                target="_blank"
                rel="noopener noreferrer nofollow"
              >
                {content}
              </a>
            ) : (
              <span key={`popup-${item.event.key}`}>{content}</span>
            );
          })}
        </div>
      </div>
    </ControlledDialog>
  );
}

export function FanScheduleCalendar({
  initialMonthKey,
  matches: initialMatches,
  events: initialEvents,
  teamId,
  action,
}: {
  initialMonthKey: string;
  teamId: string;
  matches: FanScheduleMatch[];
  events: CalendarEvent[];
  action?: ReactNode;
}) {
  const copyText = useCopy();
  const calendar = useCalendarMonth({ fanMatches: initialMatches, events: initialEvents }, teamId);
  const matches = calendar.data.fanMatches ?? initialMatches;
  const events = calendar.data.events;
  const todayDateKey = useMemo(() => {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  }, []);
  const locale = useLocale();
  const [visibleMonth, setVisibleMonth] = useState(() => monthFromKey(initialMonthKey));
  const [selectedMobileDateKey, setSelectedMobileDateKey] = useState<string | null>(null);
  const weeks = useMemo(() => calendarWeeks(visibleMonth), [visibleMonth]);
  const weekdays = locale === "ko" ? WEEKDAYS : weeks[0].map((day) => day.toLocaleDateString(locale, { weekday: "short" }));

  const matchesByDate = useMemo(() => {
    const map = new Map<string, FanScheduleMatch[]>();
    for (const match of matches) {
      const list = map.get(match.dateKey) ?? [];
      list.push(match);
      map.set(match.dateKey, list);
    }
    return map;
  }, [matches]);

  const recurringEventsByMonthDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const event of events) {
      if (!event.isRecurring) continue;
      const list = map.get(event.monthDay) ?? [];
      list.push(event);
      map.set(event.monthDay, list);
    }
    return map;
  }, [events]);

  const oneTimeEventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const event of events) {
      if (event.isRecurring) continue;
      const list = map.get(event.nextDateKey) ?? [];
      list.push(event);
      map.set(event.nextDateKey, list);
    }
    return map;
  }, [events]);

  function itemsForDate(value: string): CalendarItem[] {
    const day = dateFromKey(value);
    return [
      ...(matchesByDate.get(value) ?? []).map((match): CalendarItem => ({ kind: "match", match })),
      ...(recurringEventsByMonthDay.get(monthDay(day)) ?? []).map(
        (event): CalendarItem => ({ kind: "event", event }),
      ),
      ...(oneTimeEventsByDate.get(value) ?? []).map((event): CalendarItem => ({ kind: "event", event })),
    ].sort(itemSort);
  }

  async function changeMonth(next: Date) {
    const key = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2,"0")}`;
    if (await calendar.load(key)) { setVisibleMonth(next); setSelectedMobileDateKey(null); }
  }
  function moveMonth(offset: number) {
    void changeMonth(new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + offset, 1));
  }
  function showToday() {
    const today = dateFromKey(todayDateKey);
    void changeMonth(new Date(today.getFullYear(), today.getMonth(), 1));
  }

  const monthLabel = visibleMonth.toLocaleDateString(locale, { year: "numeric", month: "long" });
  const selectedMobileItems = selectedMobileDateKey ? itemsForDate(selectedMobileDateKey) : [];
  const hasAdContent = weeks.some((week) => week.some((day) => itemsForDate(dateKey(day)).length > 0));

  return (
    <div className="min-w-0" aria-busy={calendar.loading}>
      <div className="mb-1 flex h-9 items-center justify-between gap-2">
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => moveMonth(-1)}
            aria-label={copyText("이전 달로 이동")}
            className="grid h-9 w-9 place-items-center text-[var(--ui-muted)] hover:text-[var(--ui-ink)]"
          >
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <strong className="min-w-[116px] text-center text-[15px] font-medium text-[var(--ui-ink)]">{monthLabel}</strong>
          <button
            type="button"
            onClick={() => moveMonth(1)}
            aria-label={copyText("다음 달로 이동")}
            className="grid h-9 w-9 place-items-center text-[var(--ui-muted)] hover:text-[var(--ui-ink)]"
          >
            <ChevronRight size={20} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={showToday}
            className="ml-1 h-9 px-2 text-[14px] font-medium text-[var(--ui-muted)] hover:text-[var(--ui-ink)]"
          >
            {copyText("오늘")}
          </button>
        </div>
        {action}
      </div>

      <div role="grid" aria-label={copyText("{0} 일정", [monthLabel])} className="hidden border-b border-[var(--ui-border)] lg:block">
        <div className="grid grid-cols-7 border-b border-[var(--ui-border)] bg-[var(--ui-surface-muted)]/45" role="row">
          {weekdays.map((weekday, index) => (
            <div
              key={weekday}
              role="columnheader"
              className={`py-1.5 text-center text-[13px] font-medium ${
                index === 0 ? "text-red-500/80" : index === 6 ? "text-blue-500/80" : "text-[var(--ui-muted)]"
              }`}
            >
              {weekday}
            </div>
          ))}
        </div>
        <div role="rowgroup">
          {weeks.map((week, weekIndex) => (
            <div
              key={`desktop-week-${weekIndex}`}
              role="row"
              className="grid grid-cols-7 border-b border-[var(--ui-border)] last:border-b-0"
            >
              {week.map((day) => {
                const key = dateKey(day);
                const items = itemsForDate(key);
                const outside = day.getMonth() !== visibleMonth.getMonth();
                const isToday = key === todayDateKey;
                const hiddenCount = Math.max(0, items.length - DESKTOP_ITEM_LIMIT);

                return (
                  <div
                    key={key}
                    role="gridcell"
                    style={{ height: "clamp(136px, calc((100svh - 180px) / 6), 164px)" }}
                    className={`min-w-0 overflow-hidden border-r border-[var(--ui-border)] p-2 last:border-r-0 ${
                      outside ? "bg-[var(--ui-surface-muted)]/30" : ""
                    }`}
                  >
                    <div>
                      <div className="mb-0.5 flex h-5 items-center justify-between">
                        <span
                          aria-current={isToday ? "date" : undefined}
                          className={`grid h-5 w-5 place-items-center text-[13px] font-medium tabular-nums ${outside ? "opacity-45" : ""} ${
                            isToday
                              ? "rounded-full bg-[var(--ui-ink)] text-[var(--ui-surface)]"
                              : "text-[var(--ui-muted)]"
                          }`}
                        >
                          {day.getDate()}
                        </span>
                        {hiddenCount > 0 ? (
                          <span className="text-[13px] font-normal text-[var(--ui-muted)]">+{hiddenCount}</span>
                        ) : null}
                      </div>
                      {items.slice(0, DESKTOP_ITEM_LIMIT).map((item) => (
                        <DesktopCalendarItem
                          key={item.kind === "match" ? `match-${item.match.id}` : item.event.key}
                          item={item}
                          outside={outside}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div role="grid" aria-label={copyText("{0} 모바일 일정", [monthLabel])} className="border-b border-[var(--ui-border)] lg:hidden">
        <div className="grid grid-cols-7 border-b border-[var(--ui-border)] bg-[var(--ui-surface-muted)]/45" role="row">
          {weekdays.map((weekday, index) => (
            <div
              key={weekday}
              role="columnheader"
              className={`py-1 text-center text-[13px] font-medium ${
                index === 0 ? "text-red-500/80" : index === 6 ? "text-blue-500/80" : "text-[var(--ui-muted)]"
              }`}
            >
              {weekday}
            </div>
          ))}
        </div>
        <div role="rowgroup">
          {weeks.map((week, weekIndex) => (
            <div
              key={`mobile-week-${weekIndex}`}
              role="row"
              className="grid grid-cols-7 border-b border-[var(--ui-border)] last:border-b-0"
            >
              {week.map((day) => {
                const key = dateKey(day);
                const items = itemsForDate(key);
                const outside = day.getMonth() !== visibleMonth.getMonth();
                const isToday = key === todayDateKey;

                return (
                  <div
                    key={key}
                    role="gridcell"
                    className={`min-w-0 border-r border-[var(--ui-border)] last:border-r-0 ${
                      outside ? "bg-[var(--ui-surface-muted)]/30" : ""
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedMobileDateKey(items.length > 0 ? key : null)}
                      aria-label={copyText("{0}, 일정 {1}건 보기", [key, items.length])}
                      aria-pressed={selectedMobileDateKey === key}
                      className={`flex w-full flex-col items-center gap-0.5 py-1 transition-colors ${
                        selectedMobileDateKey === key ? "bg-[var(--ui-surface-muted)]" : ""
                      }`}
                      style={{ height: "80px" }}
                    >
                      <span
                        aria-current={isToday ? "date" : undefined}
                        className={`grid h-6 w-6 place-items-center text-[13px] font-medium tabular-nums ${outside ? "opacity-45" : ""} ${
                          isToday ? "rounded-full bg-[var(--ui-ink)] text-[var(--ui-surface)]" : "text-[var(--ui-ink)]"
                        }`}
                      >
                        {day.getDate()}
                      </span>
                      <span className="flex w-full min-w-0 flex-col gap-0.5 px-0.5" aria-hidden="true">
                        {items.slice(0, 2).map((item) => (
                          <MobileCalendarPreview
                            key={item.kind === "match" ? `mobile-match-${item.match.id}` : `mobile-event-${item.event.key}`}
                            item={item}
                            outside={outside}
                          />
                        ))}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="mt-1 flex flex-wrap items-center justify-end gap-x-2 gap-y-1 px-1 lg:hidden" aria-label={copyText("일정 색상 안내")}>
        {(Object.entries(ITEM_META) as [CalendarItemType, (typeof ITEM_META)[CalendarItemType]][]).map(([type, meta]) => (
          <span key={type} className="flex items-center gap-1 text-[13px] font-normal text-[var(--ui-muted)]">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: meta.color }} aria-hidden="true" />
            {copyText({ match: "경기", birthday: "생일", debut: "데뷔", championship: "우승", custom: "기념일" }[type])}
          </span>
        ))}
      </div>

      <AdSlot enabled={hasAdContent} placement="horizontal" className="mt-6 h-[60px] xl:h-[90px]" />

      {selectedMobileDateKey && selectedMobileItems.length > 0 ? (
        <MobileCalendarPopup
          dateKeyValue={selectedMobileDateKey}
          items={selectedMobileItems}
          onClose={() => setSelectedMobileDateKey(null)}
        />
      ) : null}
    </div>
  );
}
