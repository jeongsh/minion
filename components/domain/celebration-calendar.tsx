"use client";

import { useLocale } from "next-intl";

import { useCopy } from "@/components/i18n";
import Link from "next/link";
import { useMemo, useState, type CSSProperties } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";
import { DayPicker, type DayButtonProps } from "react-day-picker";
import { calendarEventTitle } from "@/components/domain/calendar-event-title";
import { enUS, ko, zhCN } from "react-day-picker/locale";
import "react-day-picker/style.css";

import { KitschEmptyState } from "@/components/ui/kitsch-empty-state";
import type { CalendarEvent, CalendarEventType } from "@/lib/calendar/events";
import { CELEBRATION_COLOR } from "@/lib/calendar/theme";

const TYPE_META: Record<CalendarEventType, { emoji: string; color: string; label: string }> = {
  birthday: { emoji: "🎂", color: CELEBRATION_COLOR, label: "생일" },
  debut: { emoji: "🎉", color: "#7c5cff", label: "데뷔" },
  championship: { emoji: "🏆", color: "#f5a623", label: "우승" },
  custom: { emoji: "🎈", color: "#12b886", label: "기념일" },
};

function monthDayOf(date: Date) {
  return `${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function dateKeyOf(date: Date) {
  return `${date.getFullYear()}-${monthDayOf(date)}`;
}

function ddayLabel(dday: number) {
  return dday === 0 ? "D-DAY" : `D-${dday}`;
}

function EventAvatar({ event, size = "h-11 w-11" }: { event: CalendarEvent; size?: string }) {
  const meta = TYPE_META[event.type];
  const src = event.playerImageUrl ?? (event.type !== "birthday" ? event.teamLogoUrl : null);
  return (
    <span
      className={`grid ${size} shrink-0 place-items-center overflow-hidden rounded-full text-lg`}
      style={{ background: `${meta.color}1f` }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="h-full w-full object-cover object-top" />
      ) : (
        meta.emoji
      )}
    </span>
  );
}

export function CelebrationCalendar({
  events,
  initialMonthKey,
}: {
  events: CalendarEvent[];
  /** "YYYY-MM" — 초기 표시 월 */
  initialMonthKey: string;
}) {
  const locale = useLocale();
  const copyText = useCopy();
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

  const [initYear, initMonth] = initialMonthKey.split("-").map(Number);
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const selectedMonthDay = selectedDateKey?.slice(5) ?? null;
  const selectedEvents = selectedDateKey && selectedMonthDay
    ? [
        ...(recurringEventsByMonthDay.get(selectedMonthDay) ?? []),
        ...(oneTimeEventsByDate.get(selectedDateKey) ?? []),
      ]
    : [];

  const upcoming = events.slice(0, 8);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)] lg:items-stretch">
      {/* D-day 레일 */}
      <div className="flex h-full flex-col rounded-2xl border border-[var(--ui-border)] bg-[var(--ui-surface)] p-2">
        {upcoming.length === 0 ? (
          <KitschEmptyState
            character="flag"
            title={copyText("기념일 레일 비었어요")}
            body="생일, 데뷔, 우승일이 잡히면 여기서 D-DAY를 띄울게요."
            animated
            className="min-h-[280px] border-0 bg-transparent"
          />
        ) : (
          <ul className="flex flex-col">
            {upcoming.map((event) => {
              const meta = TYPE_META[event.type];
              const isToday = event.dday === 0;
              const content = (
                <div
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition hover:bg-[var(--ui-surface-muted)]"
                  style={isToday ? { background: `${meta.color}14` } : undefined}
                >
                  <EventAvatar event={event} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-black text-[var(--ui-ink)]">
                      {meta.emoji} {calendarEventTitle(event, copyText)}
                    </p>
                    <p className="mt-0.5 truncate text-[13px] font-semibold text-[var(--ui-muted)]">
                      {new Date(event.nextDateKey).toLocaleDateString(locale, { timeZone: "UTC", month: "long", day: "numeric" })}
                      {event.teamShort ? ` · ${event.teamShort}` : ""}
                    </p>
                  </div>
                  <span
                    className="shrink-0 rounded-full px-2.5 py-1 text-[13px] font-medium text-white"
                    style={{ background: meta.color }}
                  >
                    {ddayLabel(event.dday)}
                  </span>
                </div>
              );
              return (
                <li key={event.key} className="border-b border-[var(--ui-border)] last:border-0">
                  {event.playerSlug ? (
                    <Link href={`/players/${event.playerSlug}`}>{content}</Link>
                  ) : (
                    content
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* 월 달력 */}
      <div className="relative flex h-full flex-col rounded-2xl border border-[var(--ui-border)] bg-[var(--ui-surface)] p-4">
        {/* globals.css의 커스텀 CSS는 빌드 시 var(--ui-ink) 같은 CSS 변수가 라이트 모드 값으로
            굳어버리는 문제가 있어(다크모드에서 안 먹음), 월/연도 캡션 색만은 빌드 파이프라인을
            거치지 않는 인라인 style 태그로 직접 덮어써서 다크모드에서도 제대로 보이게 한다. */}
        <style>{`.home-match-calendar .rdp-month_caption { color: var(--ui-ink) !important; }`}</style>
        <DayPicker
          defaultMonth={new Date(initYear, (initMonth || 1) - 1, 1)}
          locale={locale === "zh" ? zhCN : locale === "en" ? enUS : ko}
          showOutsideDays
          fixedWeeks
          onDayClick={(day) => {
            const md = monthDayOf(day);
            const key = dateKeyOf(day);
            const has =
              (recurringEventsByMonthDay.get(md)?.length ?? 0) > 0 ||
              (oneTimeEventsByDate.get(key)?.length ?? 0) > 0;
            setSelectedDateKey(has && selectedDateKey !== key ? key : null);
          }}
          style={
            {
              "--rdp-day-height": "44px",
              "--rdp-day_button-height": "40px",
              "--rdp-day_button-width": "40px",
            } as CSSProperties
          }
          components={{
            Chevron: ({ orientation }) => {
              const Icon =
                orientation === "left"
                  ? ChevronLeft
                  : orientation === "right"
                    ? ChevronRight
                    : orientation === "up"
                      ? ChevronUp
                      : ChevronDown;
              return <Icon size={14} strokeWidth={2.25} />;
            },
            DayButton: (props: DayButtonProps) => {
              const { day, modifiers, className, ...buttonProps } = props;
              const md = monthDayOf(day.date);
              const key = dateKeyOf(day.date);
              const dayEvents = [
                ...(recurringEventsByMonthDay.get(md) ?? []),
                ...(oneTimeEventsByDate.get(key) ?? []),
              ];
              const types = Array.from(new Set(dayEvents.map((e) => e.type)));
              return (
                <button
                  {...buttonProps}
                  className={`${className ?? ""} flex! flex-col items-center justify-center gap-0.5 leading-none ${
                    modifiers.today && !modifiers.selected
                      ? "text-[var(--ui-ink)]! ring-1! ring-inset! ring-[var(--ui-ink)]/35!"
                      : ""
                  }`}
                >
                  <span>{day.date.getDate()}</span>
                  <span className="flex h-1 items-center justify-center gap-0.5">
                    {types.slice(0, 3).map((t) => (
                      <span key={t} className="h-1 w-1 rounded-full" style={{ background: TYPE_META[t].color }} />
                    ))}
                  </span>
                </button>
              );
            },
          }}
          className="home-match-calendar"
        />

        {selectedMonthDay && selectedEvents.length > 0 ? (
          <div className="mt-auto flex flex-col gap-1.5 border-t border-[var(--ui-border)] pt-3">
            {selectedEvents.map((event) => {
              const meta = TYPE_META[event.type];
              return (
                <div key={event.key} className="flex items-center gap-2.5 rounded-xl bg-[var(--ui-surface-muted)] px-3 py-2">
                  <EventAvatar event={event} size="h-8 w-8" />
                  <span className="min-w-0 flex-1 truncate text-[13px] font-black text-[var(--ui-ink)]">
                    {meta.emoji} {calendarEventTitle(event, copyText)}
                  </span>
                  <span className="shrink-0 text-[13px] font-medium" style={{ color: meta.color }}>
                    {ddayLabel(event.dday)}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[var(--ui-border)] pt-3">
            {(Object.keys(TYPE_META) as CalendarEventType[]).map((t) => (
              <span key={t} className="flex items-center gap-1.5 text-[13px] font-medium text-[var(--ui-muted)]">
                <span className="h-2 w-2 rounded-full" style={{ background: TYPE_META[t].color }} />
                {copyText(TYPE_META[t].label)}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
