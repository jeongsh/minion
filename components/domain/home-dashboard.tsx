import { useCopy } from "@/components/use-copy";
import { Copy } from "@/components/i18n";
import Link from "next/link";
import Image from "next/image";
import marker from "@/assets/characters/pen-1.png";
import megaphone from "@/assets/characters/megapon-1.png";
import { AndroidLogo, AppleLogo } from "@/components/layout/store-logos";
import { ANDROID_PLAY_STORE_URL, IOS_APP_STORE_URL } from "@/lib/app-store-links";
import { KITSCH_PALETTES } from "@/lib/theme/palettes";
import { HomeTournamentOverview, type HomeTournamentOption } from "@/components/domain/home-tournament-overview";
import type { HomeTournamentOverview as Overview } from "@/lib/tournaments/home-overview";
import { CalendarDays, ChevronRight } from "lucide-react";
import { HomeCalendar, type HomeCalendarMatch } from "@/components/domain/home-calendar";
import { HomeCalendarWorkspace } from "@/components/domain/home-calendar-workspace";
import { HomeBoardCarousel } from "@/components/domain/home-board-carousel";
import { HomeMatchSwiper } from "@/components/domain/home-match-swiper";
import type { HomeMatchItem } from "@/components/domain/home-match-card";
import { HomePomSwiper } from "@/components/domain/home-pom-swiper";
import { CelebrationBanner } from "@/components/domain/celebration-banner";
import type { CalendarEvent } from "@/lib/calendar/events";
import type { HomePomEntry } from "@/lib/data/home-pom";
import { teams as themeTeams } from "@/lib/team-themes";
import type { Team } from "@/lib/types";
import type { CommunityPostDetail } from "@/lib/community/types";
import { SectionHeading as Heading } from "@/components/ui/section-heading";
import { AdSlot as Ad } from "@/components/ui/ad-slot";
import { TeamLogo as Logo } from "@/components/ui/team-logo";
import { AdaptiveDialog } from "@/components/responsive/adaptive-dialog";

/* 홈 뉴스/영상 비활성화: 기존 import 보관
import { HomeVideoSwiper } from "@/components/domain/home-video-swiper";
import type { HomeVideo } from "@/lib/data/lck-channel-videos";
*/

type Props = {
  teams: Team[];
  tournamentOverview: Overview;
  tournamentOptions: HomeTournamentOption[];
  matchItems: HomeMatchItem[];
  calendarMonthKey: string;
  calendarTodayKey: string;
  calendarMatches: HomeCalendarMatch[];
  calendarEvents: CalendarEvent[];
  celebrationEvents: CalendarEvent[];
  communityPosts: CommunityPostDetail[];
  communityTitle: "인기글" | "최신글";
  pomEntries: HomePomEntry[];
  // latestVideos: HomeVideo[];
  newsSection: React.ReactNode;
  insightsSection: React.ReactNode;
  ratingTicker: React.ReactNode;
};

const HOME_SECTION_SPACING = "mt-section-stack";


function HeadingSpacer() {
  return (
    <div className="invisible h-11 shrink-0" aria-hidden>
      <Heading>&nbsp;</Heading>
    </div>
  );
}

function StoveLeagueBanner() {
  const copyText = useCopy();
  return (
    <div
      className="flex items-center gap-3 rounded-2xl px-4 py-3 sm:justify-center sm:gap-5 sm:px-6 sm:py-3.5"
      style={{ backgroundColor: KITSCH_PALETTES.grapeLime.main }}
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white sm:h-10 sm:w-10">
        <Image src={marker} alt="" className="h-8 w-8 object-contain sm:h-9 sm:w-9" />
      </span>
      <span className="min-w-0 flex-1 sm:flex-initial">
        <span className="block truncate text-[13px] font-normal leading-4 sm:text-sm sm:leading-5" style={{ color: KITSCH_PALETTES.grapeLime.point }}><Copy source={"2026 LCK 스토브리그"} /></span>
        <span className="block truncate font-paperozi text-sm text-white sm:text-base"><Copy source={"이적 확정부터 FA 소식까지, 한눈에!"} /></span>
      </span>
      <Link href="/transfers" aria-label={copyText("이적시장 보기")} className="group flex shrink-0 items-center gap-0.5 rounded-lg bg-white px-2.5 py-2 text-[13px] font-medium transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:px-3.5" style={{ color: KITSCH_PALETTES.grapeLime.main }}>
        <span className="hidden sm:inline"><Copy source={"이적시장 보기"} /></span>
        <ChevronRight size={14} strokeWidth={2.5} aria-hidden className="transition group-hover:translate-x-0.5" />
      </Link>
    </div>
  );
}

function AppLaunchBanner() {
  const copyText = useCopy();
  const storeButtonClass = "flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-white px-2.5 text-[13px] font-medium transition hover:brightness-95 sm:px-3";
  return (
    <div
      className="flex items-center gap-3 rounded-2xl px-4 py-3 sm:justify-center sm:gap-5 sm:px-6 sm:py-3.5"
      style={{ backgroundColor: KITSCH_PALETTES.greenButter.deep }}
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white sm:h-10 sm:w-10">
        <Image src={megaphone} alt="" className="h-8 w-8 object-contain sm:h-9 sm:w-9" />
      </span>
      <span className="min-w-0 flex-1 sm:flex-initial">
        <span className="block truncate text-[13px] font-normal leading-4 sm:text-sm sm:leading-5" style={{ color: KITSCH_PALETTES.greenButter.point }}><Copy source={"MINION 앱 출시"} /></span>
        <span className="block truncate font-paperozi text-sm text-white sm:text-base"><Copy source={"이제 앱으로 만나요!"} /></span>
      </span>
      <span className="flex shrink-0 items-center gap-1.5">
        <a href={IOS_APP_STORE_URL} target="_blank" rel="noopener noreferrer" className={storeButtonClass} style={{ color: KITSCH_PALETTES.greenButter.deep }} aria-label={copyText("App Store에서 MINION 앱 받기")}>
          <AppleLogo size={15} />
          <span className="hidden sm:inline">App Store</span>
        </a>
        <a href={ANDROID_PLAY_STORE_URL} target="_blank" rel="noopener noreferrer" className={storeButtonClass} style={{ color: KITSCH_PALETTES.greenButter.deep }} aria-label={copyText("Google Play에서 MINION 앱 받기")}>
          <AndroidLogo size={15} />
          <span className="hidden sm:inline">Google Play</span>
        </a>
      </span>
    </div>
  );
}

export function HomeDashboard({
  teams,
  tournamentOverview,
  tournamentOptions,
  matchItems,
  calendarMonthKey,
  calendarMatches,
  calendarEvents,
  celebrationEvents,
  communityPosts,
  communityTitle,
  pomEntries,
  // latestVideos,
  newsSection,
  insightsSection,
  ratingTicker,
}: Props) {
  const copyText = useCopy();
  const activeTeams = themeTeams
    .map(
      (theme) =>
        teams.find(
          (team) =>
            team.id === theme.id ||
            team.slug === theme.slug ||
            team.fanSiteHost === theme.fanSiteHost,
        ) ?? theme,
    )
    .slice(0, 10);
  return (
    <main className="layout-wide hub-home pb-16 pt-4 text-[var(--ui-ink)] sm:pt-7">
      {/* 상단 묶음(매치, 한줄평, 이벤트 배너 슬라이드, 광고)은 한 리듬의 gap으로만 띄운다. 자식에 개별 margin을 주지 않는다. */}
      <div className="flex flex-col gap-related-group">
      <section aria-label={copyText("매치")}>
        <HomeMatchSwiper items={matchItems} />
        <div className="mt-2 xl:hidden">
          <AdaptiveDialog
            title={copyText("LCK 캘린더")}
            trigger={
              <>
                <CalendarDays className="size-4" strokeWidth={2} />
                <Copy source={"월간 캘린더 보기"} />
              </>
            }
            triggerClassName="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--ui-card-bg)] px-4 text-sm font-medium text-[var(--ui-ink)] transition-colors hover:bg-[var(--ui-card-hover)]"
            triggerAriaLabel={copyText("LCK 캘린더 열기")}
            panelClassName="sm:max-w-[400px]"
          >
            <HomeCalendar
              scope="home"
              initialMonthKey={calendarMonthKey}
              matches={calendarMatches}
              events={calendarEvents}
            />
          </AdaptiveDialog>
        </div>
      </section>

      {ratingTicker}

      <section>
        <CelebrationBanner
          events={celebrationEvents}
          extraSlides={[<StoveLeagueBanner key="stove-league" />, <AppLaunchBanner key="app-launch" />]}
        />
      </section>

      <Ad
        enabled={matchItems.length > 0}
        placement="horizontal"
        format="auto"
        className="h-[100px] md:h-[60px] xl:h-[90px]"
      />
      </div>

      <section className={HOME_SECTION_SPACING}>
        <Heading href={communityTitle === "인기글" ? "/community?view=hot" : "/community"}>{communityTitle}</Heading>
        <HomeBoardCarousel posts={communityPosts} />
      </section>

      {newsSection}

      {pomEntries.length > 0 ? (
        <section className={HOME_SECTION_SPACING}>
          <Heading href="/players" caption={copyText("공식 MVP")}><Copy source={"최근 POM"} /></Heading>
          <HomePomSwiper entries={pomEntries} />
        </section>
      ) : null}

      <section className={HOME_SECTION_SPACING}>
        <Heading href="/teams"><Copy source={"팀 채널"} /></Heading>
        <div className="grid grid-cols-5 gap-2 sm:grid-cols-10 sm:gap-3 xl:gap-4">
          {activeTeams.map((team) => {
            const slug =
              themeTeams.find((t) => t.id === team.id)?.fanSiteHost ?? team.slug;
            return (
              <Link
                key={team.id}
                href={`/fan/${slug}`}
                title={copyText(team.name)}
                className="group flex justify-center"
              >
                <Logo
                  team={team}
                  themeAware
                  size="h-11 w-11 transition group-hover:-translate-y-1 group-hover:shadow-lg sm:h-12 sm:w-12 xl:h-16 xl:w-16"
                />
              </Link>
            );
          })}
        </div>
      </section>

      <Ad enabled={matchItems.length > 0} placement="horizontal" className="mt-8 h-[100px] sm:mt-10 md:h-[60px] xl:h-[90px]" />

      <section className={`${HOME_SECTION_SPACING} grid gap-4 xl:grid-cols-3`}>
        <div className="flex min-w-0 flex-col xl:col-span-2">
          <HomeTournamentOverview overview={tournamentOverview} options={tournamentOptions} teams={teams} />
        </div>
        <div className="hidden min-w-0 flex-col xl:flex">
          <div className="hidden xl:block">
            <HeadingSpacer />
          </div>
          <HomeCalendarWorkspace
            initialMonthKey={calendarMonthKey}
            matches={calendarMatches}
            events={calendarEvents}
            compactOnDesktop
          />
        </div>
      </section>

      {/* 홈 영상 비활성화: 기존 섹션 보관
      <section className={HOME_SECTION_SPACING}>
        <Heading>최신 영상</Heading>
        <HomeVideoSwiper videos={latestVideos} />
        <Ad
          enabled={matchItems.length > 0}
        placement="horizontal"
          format="auto"
          className="mt-8 h-[100px] sm:mt-10 md:h-[60px] xl:h-[90px]"
        />
      </section>
      */}

      {insightsSection}
      <div>
        <Ad
          enabled={matchItems.length > 0}
        placement="horizontal"
          format="auto"
          className="mt-8 h-[100px] sm:mt-10 md:h-[60px] xl:h-[90px]"
        />
      </div>
    </main>
  );
}
