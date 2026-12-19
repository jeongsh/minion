const KST_TIMEZONE = 'Asia/Seoul';

function partsOf(value: string | Date, options: Intl.DateTimeFormatOptions) {
  const date = typeof value === 'string' ? new Date(value) : value;
  return new Intl.DateTimeFormat('en-CA', { timeZone: KST_TIMEZONE, ...options }).formatToParts(date);
}

export function dateKeyKST(value: string | Date) {
  const parts = partsOf(value, { year: 'numeric', month: '2-digit', day: '2-digit' });
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function formatTimeKST(value: string) {
  return new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', hour12: false, minute: '2-digit', timeZone: KST_TIMEZONE }).format(new Date(value));
}

export function getMonthKST(value: string) {
  return Number(new Intl.DateTimeFormat('en-US', { month: 'numeric', timeZone: KST_TIMEZONE }).format(new Date(value)));
}

export function getYearKST(value: string) {
  return Number(new Intl.DateTimeFormat('en-US', { timeZone: KST_TIMEZONE, year: 'numeric' }).format(new Date(value)));
}

export function currentKSTMonthYear() {
  const now = new Date();
  return {
    month: Number(new Intl.DateTimeFormat('en-US', { month: 'numeric', timeZone: KST_TIMEZONE }).format(now)),
    year: Number(new Intl.DateTimeFormat('en-US', { timeZone: KST_TIMEZONE, year: 'numeric' }).format(now)),
  };
}

export function calendarWeekdays(locale: string) {
  const formatter = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });
  return Array.from({ length: 7 }, (_, index) => formatter.format(new Date(Date.UTC(2023, 0, index + 1))));
}

export function calendarMonth(locale: string, year: number, month: number) {
  return new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1)));
}

export function calendarDay(locale: string, key: string) {
  return new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(key));
}

export function localizedElapsedTime(value: string, locale: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60_000));
  if (minutes >= 1440) return date.toLocaleDateString(locale);
  if (minutes < 1) return locale === 'zh' ? '刚刚' : 'Just now';
  const hours = Math.floor(minutes / 60);
  if (locale === 'zh') return hours ? `${hours}小时前` : `${minutes}分钟前`;
  return hours ? `${hours}h ago` : `${minutes}m ago`;
}

export type WeekDate = { day: number; key: string; weekday: string };

export function monthDatesKST(year: number, month: number, locale: string): WeekDate[] {
  const weekdays = calendarWeekdays(locale);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Array.from({ length: lastDay }, (_, index) => {
    const day = index + 1;
    const date = new Date(Date.UTC(year, month - 1, day));
    return {
      day,
      key: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      weekday: weekdays[date.getUTCDay()],
    };
  });
}

export function dateHeadingKST(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: KST_TIMEZONE, weekday: 'long' }).format(new Date(value));
}

type MatchDisplayState = { bestOf: number | null; status: string; teamAScore: number | null; teamBScore: number | null; winnerTeamId: string | null };

/** 승부가 결정됐는데 동기화가 늦어 status가 아직 live인 경우까지 종료로 본다. 웹 lib/match-display.ts와 동일한 판정. */
export function isMatchFinished(match: MatchDisplayState) {
  if (match.status === 'completed' || match.winnerTeamId) return true;
  if (!match.bestOf || match.teamAScore == null || match.teamBScore == null) return false;
  const winsNeeded = Math.floor(match.bestOf / 2) + 1;
  return Math.max(match.teamAScore, match.teamBScore) >= winsNeeded;
}

export function isMatchLive(match: MatchDisplayState) {
  return match.status === 'live' && !isMatchFinished(match);
}

export function matchStatusLabel(status: string) {
  if (status === 'completed') return '종료';
  if (status === 'live') return '진행 중';
  return '예정';
}
