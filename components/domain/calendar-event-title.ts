import type { CalendarEvent } from "@/lib/calendar/events";
import type { createCopy } from "@/components/use-copy";

export function calendarEventTitle(event: CalendarEvent, t: ReturnType<typeof createCopy>) {
  if (event.type === "birthday") return t("{0} 생일", [event.subjectName]);
  const debut = event.title.match(/^(.+) 데뷔(?: (\d+)(일|주년))?$/);
  if (debut) {
    const [, subject, count, unit] = debut;
    if (!count) return t("{0} 데뷔", [subject]);
    return t(unit === "일" ? "{0} 데뷔 {1}일" : "{0} 데뷔 {1}주년", [subject, count]);
  }
  return t(event.title);
}
