import { calendarEventTitle } from "@/components/domain/calendar-event-title";
import { useCopy } from "@/components/use-copy";
import Link from "next/link";
import type { ReactElement } from "react";
import { CelebrationSlides } from "@/components/domain/celebration-slides";
import { ChevronRight } from "lucide-react";

import {
  celebrationBoardHref,
  celebrationWriteHref,
  type CalendarEvent,
} from "@/lib/calendar/events";
import { CALENDAR_EVENT_BANNER_THEME } from "@/lib/calendar/theme";

const TYPE_EMOJI: Record<CalendarEvent["type"], string> = {
  birthday: "🎂",
  debut: "🎉",
  championship: "🏆",
  custom: "🎈",
};

/** 배너를 누르면 갈 곳. board=팀 게시판, write=축하글 작성 폼. */
export type CelebrationAction = "board" | "write";

/** 윗줄 — 무슨 날인지. */
function eyebrow(event: CalendarEvent, t: ReturnType<typeof useCopy>) {
  if (event.key.split(":")[1] === "a8fb5123-271d-4dd8-8297-0b214a6f356f") {
    return t("데마시아컵 우승");
  }
  if (event.type === "birthday") {
    return event.yearsCount
      ? t("오늘은 {0} 선수의 {1}번째 생일!", [event.subjectName, event.yearsCount])
      : t("오늘은 {0} 선수의 생일!", [event.subjectName]);
  }
  if (event.type === "championship" && event.teamFanSlug === "fox") {
    return t("피어엑스 우승을 축하합니다!");
  }
  return t("오늘은 {0}!", [calendarEventTitle(event, t)]);
}

/** 아랫줄 — 어디서 뭘 하면 되는지. */
function headline(event: CalendarEvent, action: CelebrationAction, t: ReturnType<typeof useCopy>) {
  if (action === "write") return t("축하 글을 남겨주세요");
  const where = event.teamShort ?? event.teamName;
  return where ? t("{0} 커뮤니티에서 함께 축하해요", [t(where)]) : t("커뮤니티에서 함께 축하해요");
}

function CelebrationCard({ event, action }: { event: CalendarEvent; action: CelebrationAction }) {
  const t = useCopy();
  const href = action === "write" ? celebrationWriteHref(event) : celebrationBoardHref(event);
  const ctaLabel = action === "write" ? "축하글 쓰기" : "축하하러 가기";
  const isFearxChampionship = event.type === "championship" && event.teamFanSlug === "fox";
  const imageUrl = isFearxChampionship ? event.teamLogoUrl : event.playerImageUrl;
  const theme = isFearxChampionship
    ? {
        background: event.teamColor ?? "#fed200",
        accent: "#111111",
        soft: "#ffffff",
        foreground: "#111111",
      }
    : CALENDAR_EVENT_BANNER_THEME[event.type];

  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-2xl px-4 py-3 transition sm:justify-center sm:gap-5 sm:px-6 sm:py-3.5"
      style={{ background: theme.background }}
    >
      <span
        className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full text-lg sm:h-10 sm:w-10"
        style={{ background: theme.soft }}
      >
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageUrl}
            alt=""
            className={isFearxChampionship ? "h-full w-full object-contain" : "h-full w-full object-cover object-top"}
          />
        ) : (
          TYPE_EMOJI[event.type]
        )}
      </span>

      <span className="min-w-0 flex-1 sm:flex-initial">
        <span
          className="block truncate text-[13px] leading-4 sm:text-sm sm:leading-5"
          style={{ color: theme.accent }}
        >
          {eyebrow(event, t)}
        </span>
        <span className="block truncate font-paperozi text-sm sm:text-base" style={{ color: theme.foreground }}>
          {headline(event, action, t)}
        </span>
      </span>

      <span
        className="flex shrink-0 items-center gap-0.5 rounded-lg bg-white px-2.5 py-2 text-[13px] font-medium sm:px-3.5"
        style={{ color: isFearxChampionship ? theme.foreground : theme.background }}
      >
        <span className="hidden sm:inline">{t(ctaLabel)}</span>
        <ChevronRight size={14} strokeWidth={2.5} />
      </span>
    </Link>
  );
}

/**
 * 오늘의 기념일 배너.
 * 홈/팬홈에서는 팀 게시판으로 보내고, 게시판 상단에서는 축하글 작성으로 보낸다.
 */
export function CelebrationBanner({
  events,
  action = "board",
  extraSlides = [],
}: {
  events: CalendarEvent[];
  action?: CelebrationAction;
  /** 축하 카드 뒤에 이어 붙일 상시 배너. 각 요소에 key가 있어야 한다. */
  extraSlides?: ReactElement[];
}) {
  const slides = [
    ...events.map((event) => <CelebrationCard key={event.key} event={event} action={action} />),
    ...extraSlides,
  ];
  if (slides.length === 0) return null;
  if (slides.length === 1) return slides[0];
  return (
    <CelebrationSlides label={extraSlides.length > 0 ? "이벤트 배너" : "축하 배너"}>
      {slides}
    </CelebrationSlides>
  );
}
