import { getAdjacentPredictionMatchDate, getMatchesInRange } from "@/lib/data/lck";
import { kstWeekStart } from "@/lib/sync/fan-header-selection";

const DAY_MS = 86_400_000;

export async function getPredictionWeek(now: number, requestedWeek?: string) {
  const latestMatchTime = now + 21 * DAY_MS;
  const latestWeek = kstWeekStart(new Date(latestMatchTime));
  const todayWeek = kstWeekStart(new Date(now));
  let week = todayWeek;

  const requestedStart = requestedWeek && /^\d{4}-\d{2}-\d{2}$/.test(requestedWeek)
    ? new Date(`${requestedWeek}T00:00:00+09:00`)
    : null;
  if (requestedStart && requestedStart.getUTCFullYear() > 0
    && kstWeekStart(requestedStart) === requestedWeek && requestedWeek <= latestWeek) {
    week = requestedWeek;
  } else {
    const todayStart = new Date(`${todayWeek}T00:00:00+09:00`).toISOString();
    const first = await getAdjacentPredictionMatchDate(todayStart, "after");
    const start = first && Date.parse(first) <= latestMatchTime
      ? first
      : await getAdjacentPredictionMatchDate(todayStart, "before");
    if (start) week = kstWeekStart(new Date(start));
  }

  const start = new Date(`${week}T00:00:00+09:00`);
  const startIso = start.toISOString();
  const endIso = new Date(start.getTime() + 7 * DAY_MS).toISOString();
  const [matches, previous, next] = await Promise.all([
    getMatchesInRange(startIso, endIso),
    getAdjacentPredictionMatchDate(startIso, "before"),
    getAdjacentPredictionMatchDate(endIso, "after"),
  ]);

  return {
    matches: matches.filter((match) => match.teamAId && match.teamBId && Date.parse(match.matchDate) <= latestMatchTime),
    navigation: {
      current: week,
      previous: previous ? kstWeekStart(new Date(previous)) : null,
      next: next && Date.parse(next) <= latestMatchTime ? kstWeekStart(new Date(next)) : null,
    },
  };
}
