import { getServerCopy } from "@/i18n/server";
import { MatchDateTime } from "@/components/domain/match-time";
import { createCopy, useCopy } from "@/components/use-copy";
import { getTranslations } from "next-intl/server";
import { Copy } from "@/components/i18n";
import Link from "next/link";
import { Play } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { notFound } from "next/navigation";
import { siteBaseUrl } from "@/lib/site";
import { youtubeThumbnailUrl, youtubeVideoIdFromUrl } from "@/lib/youtube";

import { PredictionMatchBar } from "@/components/domain/prediction-match-bar";
import { JsonLd } from "@/components/seo/json-ld";
import { ShareButton } from "@/components/ui/share-button";
import { MatchResultSeen } from "@/components/domain/match-result-seen";
import { SetVodPlayer } from "@/components/domain/set-vod-player";
import { SegmentedControl, type TabItem } from "@/components/ui/tabs";
import { buttonClassName } from "@/components/ui/button";
import { AdSlot } from "@/components/ui/ad-slot";
import { AutoAdContent } from "@/components/ads/auto-ad-content";
import { MatchSetSkeleton } from "@/components/navigation/route-loading-skeleton";
import { TeamLogo } from "@/components/ui/team-logo";
import {
  getAllPlayers,
  getAllTeams,
  getChampions,
  getOwnSetRatings,
  getSetRatingSummary,
  type SetRatingSummary,
  getMatchById,
  getMatches,
  getPlayerBenchmarkStatLines,
  getPlayerStatLines,
  getSets,
  getMatchVodsByMatchId,
  getSetsByMatchId,
  getStages,
  getTournaments,
} from "@/lib/data/lck";
import { championImage, pickerChampions } from "@/lib/champions";
import type { Champion, FanRating, Match, Player, PlayerStatLine, SetResult, Team } from "@/lib/types";
import { isMatchFinished, isMatchLive, matchStatusLabel, matchStageLabel } from "@/lib/match-display";
import {
  getSetRatingStartedAt,
  isSetRatingOpen,
  isSetRatingSnapshotReady,
} from "@/lib/set-status";
import {
  matchHref,
  teamLabel,
} from "@/lib/view-data";
import { getPredictionMarketData } from "@/lib/predictions";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getMatchAiPreview } from "@/lib/match-preview-ai";
import { getStoredMatchBriefingData } from "@/lib/data/match-briefing";
import { matchBriefingSample } from "@/lib/match-briefing-stats";
import { buildChampionPriority, buildLeagueSetRecord, buildMatchBriefingVisuals, buildTeamStyles, type BriefingTeamVisuals, type DragonEvent } from "@/lib/match-preview-visuals";
import { buildMatchPreviewRecords, type SetFirstObjectives } from "@/lib/match-preview-records";
import { getDragonEvents, getSetFirstObjectives } from "@/lib/data/match-preview-timeline";
import { buildMatchPreviewAccuracy, type StoredPreviewPrediction } from "@/lib/match-preview-accuracy";
import { getStoredPreviewPredictions } from "@/lib/data/match-preview-accuracy";
import type { MatchPowerRankings } from "@/lib/power-rankings";
import { compactMatchStageName, compactMatchTournamentName } from "@/lib/match-header-labels";

import { LiveMatchFeed } from "./live-match-feed";
import { LiveMatchScoreBox } from "./live-match-score-box";
import { MatchPreview } from "./match-preview";
import { SetDetailContent } from "./set-detail-content";
import { SetRatingForm } from "./set-rating-form";
import { RatingCommentList } from "./rating-comment-list";
import { getMatchRatingComments } from "@/lib/data/match-rating-comments";
import { fanRatingSummaryLeader } from "@/lib/fan-rating";
import { MatchSetSelect } from "./match-set-select";

type MatchTab = "preview" | "data" | "rating" | "video" | "live";

const TAB_LABELS: Record<MatchTab, string> = {
  preview: "프리뷰",
  data: "세트",
  rating: "평가",
  video: "영상",
  live: "라이브",
};

function CompactTeamBlock({
  align = "left",
  team,
  teamName,
}: {
  align?: "left" | "right";
  team?: Team;
  teamName: string;
}) {
  const isRight = align === "right";
  const nameBlock = (
    <div className={`min-w-0 ${isRight ? "text-left" : "text-right"}`}>
      <p className="truncate text-[16px] font-black leading-tight text-[var(--ui-ink)] sm:text-[20px]">
        {teamName}
      </p>
    </div>
  );
  const logo = <TeamLogo team={team} size="h-9 w-9 sm:h-12 sm:w-12" plain themeAware />;

  return (
    <div
      className={`grid min-w-0 items-center gap-2 px-0.5 sm:gap-3 sm:px-1 ${
        isRight
          ? "justify-self-stretch grid-cols-[auto_minmax(0,1fr)]"
          : "justify-self-stretch grid-cols-[minmax(0,1fr)_auto]"
      }`}
    >
      {isRight ? (
        <>
          {logo}
          {nameBlock}
        </>
      ) : (
        <>
          {nameBlock}
          {logo}
        </>
      )}
    </div>
  );
}

function PlayerHighlight({
  label,
  player,
}: {
  label: string;
  player?: Player;
}) {
  return (
    <span className="flex min-w-0 items-center gap-1.5 rounded-full bg-[var(--ui-surface)] py-1 pl-1 pr-2 shadow-sm">
      <span className="grid h-5 w-5 shrink-0 place-items-center overflow-hidden rounded-full bg-[var(--ui-surface-muted)]">
        {player?.profileImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={player.profileImageUrl} alt="" className="h-full w-full object-cover object-top" />
        ) : (
          <span className="text-[13px] font-medium text-[var(--ui-muted)]">{player?.name?.slice(0, 2) ?? "-"}</span>
        )}
      </span>
      <span className="text-xs font-medium tracking-[0.08em] text-[var(--ui-muted)]"><Copy source={label} /></span>
      <span className="truncate text-[13px] font-medium text-[var(--ui-ink)]">{player?.name ?? <Copy source={"집계 전"} />}</span>
    </span>
  );
}

function tabHref(tab: MatchTab, setId?: string) {
  const params = new URLSearchParams({ tab });

  if (setId) {
    params.set("set", setId);
  }

  return `?${params.toString()}`;
}

function normalizeTab(value: string | undefined, fallback: MatchTab): MatchTab {
  return value === "preview" ||
    value === "data" ||
    value === "rating" ||
    value === "video" ||
    value === "live"
    ? value
    : fallback;
}

function TabNav({
  activeTab,
  activeSet,
  sets,
  showLive,
}: {
  activeTab: MatchTab;
  activeSet?: SetResult;
  sets: SetResult[];
  showLive: boolean;
}) {
  const copyText = useCopy();
  const firstSetId = sets[0]?.id;
  const items: TabItem[] = [
    { key: "preview", label: TAB_LABELS.preview, href: tabHref("preview") },
    ...(showLive ? [{ key: "live", label: TAB_LABELS.live, href: tabHref("live") }] : []),
    ...(sets.length > 0
      ? [{ key: "data", label: TAB_LABELS.data, href: tabHref("data", firstSetId) }]
      : []),
    { key: "rating", label: TAB_LABELS.rating, href: tabHref("rating", firstSetId) },
    { key: "video", label: TAB_LABELS.video, href: tabHref("video") },
  ];

  return (
    <div className="champion-mobile-sticky-tabs sticky z-30 -mx-[var(--layout-gutter)] -mt-3 bg-[var(--page-background)] px-[var(--layout-gutter)] py-2 md:static md:mx-0 md:px-0 md:py-0">
      <div className="flex items-center justify-between gap-2 md:hidden">
        <div className="min-w-0 flex-1">
          <SegmentedControl
            stretch
            items={items.map((item) => ({ ...item, scroll: false }))}
            activeKey={activeTab}
            ariaLabel={copyText("매치 상세 탭")}
            className="max-w-full overflow-x-auto"
          />
        </div>
        {(activeTab === "data" || activeTab === "rating") && sets.length > 0 ? (
          <MatchSetSelect
            options={sets.map((set) => ({ value: set.id, label: copyText("{0}세트", [set.setNumber]) }))}
            selected={activeSet?.id ?? firstSetId ?? ""}
            tab={activeTab}
          />
        ) : null}
      </div>
      <nav
        aria-label={copyText("매치 상세 탭")}
        className="tab-scroll hidden h-10 grid-flow-col auto-cols-fr overflow-x-auto md:grid md:max-w-full md:gap-0.5 md:rounded-[10px] md:bg-[var(--ui-card-bg)] md:p-[3px]"
      >
        {items.map((item) => {
          const isActive = item.key === activeTab;

          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`flex h-full min-w-[4.25rem] shrink-0 items-center justify-center whitespace-nowrap border-b-2 px-2 text-[14px] font-medium transition-colors md:rounded-lg ${
                isActive
                  ? "border-[var(--accent)] text-[var(--ui-ink)] md:border md:border-[var(--ui-border)] md:bg-[var(--ui-surface)] md:dark:bg-[var(--ui-border)]"
                  : "border-transparent text-[var(--ui-muted)] hover:text-[var(--ui-ink)]"
              }`}
            >
              <Copy source={item.label} />
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

/**
 * 탭 안에서 세트를 좁히는 2차 컨트롤이라 세그먼티드 컨트롤 언어를 쓴다.
 * 세트가 하나뿐이어도 현재 세트를 명확히 보여주기 위해 그린다.
 */
function SetSelector({
  sets,
  activeSet,
  tab = "data",
  snapshotHref,
  matchSnapshotHref,
}: {
  sets: SetResult[];
  activeSet?: SetResult;
  tab?: Extract<MatchTab, "data" | "rating">;
  snapshotHref?: string;
  matchSnapshotHref?: string;
}) {
  const copyText = useCopy();
  if (sets.length === 0 && !snapshotHref && !matchSnapshotHref) return null;

  return (
    <div className="sticky top-16 z-30 hidden items-center justify-between gap-2 bg-[var(--page-background)] py-1.5 md:flex">
      {sets.length > 0 ? (
        <SegmentedControl
          items={sets.map((set) => ({
            key: set.id,
            label: copyText("{0}세트", [set.setNumber]),
            href: tabHref(tab, set.id),
            scroll: false,
          }))}
          activeKey={activeSet?.id ?? ""}
          ariaLabel={copyText("세트 선택")}
          className="tab-scroll min-w-0 max-w-full overflow-x-auto [&>a]:text-sm [&>a]:font-medium"
        />
      ) : <span />}
      <div className="ml-auto flex shrink-0 items-center gap-2">
      {snapshotHref ? (
        <Link
          href={snapshotHref}
          title={copyText("세트 스냅샷 보기")}
          aria-label={copyText("세트 스냅샷 보기")}
          className={buttonClassName({ variant: "neutral", className: "hidden h-[34px]! sm:inline-flex" })}
        >
          <span><Copy source={"세트 스냅샷"} /></span>
        </Link>
      ) : null}
      {matchSnapshotHref ? (
        <Link
          href={matchSnapshotHref}
          title={copyText("전체 스냅샷 보기")}
          aria-label={copyText("전체 스냅샷 보기")}
          className={buttonClassName({ variant: "secondary", className: "hidden h-[34px]! sm:inline-flex" })}
        >
          <span><Copy source={"전체 스냅샷"} /></span>
        </Link>
      ) : null}
      </div>
    </div>
  );
}

const positionOrder = new Map<Player["position"], number>(
  ["TOP", "JGL", "MID", "BOT", "SUP"].map((position, index) => [
    position as Player["position"],
    index,
  ]),
);

function MatchRatingPanel({
  matchId,
  routeMatchId,
  set,
  sets,
  teams,
  players,
  playerStatLines,
  ownRatings,
  ratingSummary,
  reviewPage,
  champions,
  isLoggedIn,
  currentUserId,
}: {
  matchId: string;
  routeMatchId: string;
  set?: SetResult;
  sets: SetResult[];
  teams: Team[];
  players: Player[];
  playerStatLines: PlayerStatLine[];
  ownRatings: FanRating[];
  ratingSummary: SetRatingSummary[];
  reviewPage: Awaited<ReturnType<typeof getMatchRatingComments>>;
  champions: Champion[];
  isLoggedIn: boolean;
  currentUserId?: string;
}) {
  if (!set) {
    return (
      <div className="rounded-2xl border border-dashed border-[var(--ui-border)] bg-[var(--ui-surface)] p-4 text-[15px] text-[var(--ui-muted)]">
        <Copy source={"투표할 세트가 없습니다."} />
      </div>
    );
  }

  const setLines = playerStatLines.filter((line) => line.setId === set.id);
  const ratingStartedAt = getSetRatingStartedAt(set);
  const ratingOpen = isSetRatingOpen(set);
  const snapshotReady = isSetRatingSnapshotReady(set);
  const snapshotHref = `/matches/${routeMatchId}/sets/${set.id}/snapshot`;
  const matchSnapshotHref = `/matches/${routeMatchId}/snapshot`;
  const leader = fanRatingSummaryLeader(ratingSummary, set.winnerTeamId);
  const selectableLines = [...setLines].sort((a, b) => {
    if (a.teamId !== b.teamId) return a.teamId === set.blueTeamId ? -1 : 1;
    return (
      (positionOrder.get(a.position) ?? 99) -
      (positionOrder.get(b.position) ?? 99)
    );
  });

  return (
    <div className="flex flex-col gap-4">
      <SetSelector
        sets={sets}
        activeSet={set}
        tab="rating"
        snapshotHref={snapshotReady ? snapshotHref : undefined}
        matchSnapshotHref={sets.length > 0 ? matchSnapshotHref : undefined}
      />

      <section>
        <div>
          <SetRatingForm
            key={set.id}
            matchId={matchId}
            setId={set.id}
            blueTeamId={set.blueTeamId}
            ratingOpen={ratingOpen}
            isLoggedIn={isLoggedIn}
            loginHref={`/login?next=${encodeURIComponent(`/matches/${routeMatchId}?tab=rating&set=${set.id}`)}`}
            ratingStatusNote={
              ratingOpen && ratingStartedAt !== null
                ? undefined
                : "세트 상태가 경기종료 또는 상세데이터 동기화일 때 투표가 열립니다."
            }
            playerOptions={selectableLines.map((line) => {
              const player = players.find((item) => item.id === line.playerId);
              const champion = champions.find((item) => item.id === line.championId);
              const team = teams.find((item) => item.id === line.teamId);
              const summary = ratingSummary.find(rating => rating.playerId === line.playerId);
              const myRating = currentUserId
                ? ownRatings.find((rating) => rating.playerId === line.playerId)
                : undefined;
              return {
                value: line.playerId,
                name: player?.name ?? "-",
                position: line.position,
                teamId: line.teamId,
                teamName: team?.shortName ?? team?.name ?? "-",
                teamLogoUrl: team?.logoUrl || undefined,
                teamPrimaryColor: team?.primaryColor,
                profileImageUrl: player?.profileImageUrl || undefined,
                championImageUrl: championImage(champion) || undefined,
                championName: champion?.name,
                averageRating: summary ? summary.total / summary.count : undefined,
                ratingCount: summary?.count ?? 0,
                myRating: myRating?.rating,
                myReview: myRating?.review,
                isPog: leader?.playerId === line.playerId,
              };
            })}
          />
        </div>
      </section>

      <section className="mt-3 sm:mt-5">
        <RatingCommentList
          key={set.id + (reviewPage.items[0]?.id ?? "")}
          matchId={matchId}
          setId={set.id}
          viewerId={currentUserId}
          initialPage={reviewPage}
          players={ratingSummary.filter(row => row.reviewCount > 0).map(row => ({ id: row.playerId, name: players.find(player => player.id === row.playerId)?.name ?? "-", count: row.reviewCount }))}
        />
      </section>
    </div>
  );
}

export async function generateMetadata({ params }: { params: Promise<{ matchId: string }> }): Promise<Metadata> {
  const translateMeta = await getServerCopy();
  const { matchId } = await params;
  const match = await getMatchById(matchId);
  if (!match) return { title: translateMeta("경기를 찾을 수 없습니다 | MINION") };

  const [teams, tournaments] = await Promise.all([getAllTeams(), getTournaments()]);
  const teamAName = teamLabel(teams, match.teamAId);
  const teamBName = teamLabel(teams, match.teamBId);
  const tournament = tournaments.find((item) => item.id === match.tournamentId);
  const hasScore = match.teamAScore !== null || match.teamBScore !== null;
  const scoreLabel = hasScore ? ` ${match.teamAScore ?? 0}:${match.teamBScore ?? 0} ` : " vs ";
  const tournamentName = tournament?.name ?? "LCK";
  const dateLabel = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric" }).format(new Date(match.matchDate));
  const title = `${teamAName}${scoreLabel}${teamBName} ${translateMeta(hasScore ? "경기 결과" : "프리뷰와 승부예측")} - ${tournamentName} | MINION`;
  const description = hasScore
    ? `${dateLabel} ${tournamentName} ${teamAName} vs ${teamBName} 경기 결과. 세트별 스코어, 선수 스탯, 밴픽과 팬 평가, 승부예측 결과를 확인하세요.`
    : `${dateLabel} ${tournamentName} ${teamAName} vs ${teamBName} 프리뷰. 맞대결 전적과 최근 흐름, 세트 스코어 분포, 진영별 승률, 팬 예측 비율을 확인하세요.`;
  const canonicalPath = matchHref(match);

  return {
    title,
    description,
    alternates: { canonical: canonicalPath },
    // 이미지는 같은 폴더의 opengraph-image, twitter-image가 매치별 카드로 만든다.
    openGraph: { title, description, url: `${siteBaseUrl()}${canonicalPath}`, type: "article" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function MatchDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ matchId: string }>;
  searchParams: Promise<{ tab?: string; set?: string }>;
}) {
  const copyText = createCopy(await getTranslations());
  const [{ matchId }, query] = await Promise.all([params, searchParams]);
  const match = await getMatchById(matchId);

  if (!match) {
    notFound();
  }

  const currentUser = await getCurrentUser();

  const [
    teams,
    players,
    matchSets,
    predictionMarket,
    tournaments,
    stages,
    setVods,
  ] = await Promise.all([
    getAllTeams(),
    getAllPlayers(),
    getSetsByMatchId(match.id),
    getPredictionMarketData(currentUser?.id, match.id),
    getTournaments(),
    getStages(),
    getMatchVodsByMatchId(match.id),
  ]);

  const requestedSet = matchSets.find((set) => set.id === query.set || String(set.setNumber) === query.set);
  const defaultSet =
    requestedSet ??
    matchSets.find((set) => set.setNumber === 1) ??
    matchSets[0];
  const defaultTab: MatchTab = defaultSet ? "data" : "preview";
  const activeTab = normalizeTab(query.tab, defaultTab);
  const activeSet = requestedSet ?? defaultSet;
  // 아래 둘은 "rating" 탭에서만 쓰인다(MatchRatingPanel). 다른 탭에선 조회하지 않는다.
  const [matchPlayerStatLines, ratingSummary, ownRatings, reviewPage] = activeTab === "rating" && activeSet
    ? await Promise.all([
      getPlayerStatLines(activeSet.id), getSetRatingSummary(activeSet.id),
      getOwnSetRatings(activeSet.id, currentUser?.id),
      getMatchRatingComments(match.id, activeSet.id, null, null, currentUser?.id),
    ])
    : [[], [], [], { items: [], nextCursor: null }];
  const tournament = tournaments.find((item) => item.id === match.tournamentId);
  const stage = stages.find((item) => item.id === match.stageId);
  const teamA = teams.find((team) => team.id === match.teamAId);
  const teamB = teams.find((team) => team.id === match.teamBId);
  const hasResolvedPreviewTeams = Boolean(teamA && teamB
    && teamA.id !== teamB.id
    && [teamA, teamB].every((team) =>
      !/^(?:TBD|TBA|미정|미정 팀|Unknown|-)$/i.test(team.shortName.trim())
      && !/^(?:TBD|TBA|미정|미정 팀|Unknown|-)$/i.test(team.name.trim())));
  const hasAdContent = hasResolvedPreviewTeams || matchPlayerStatLines.length > 0;
  const teamAName = teamLabel(teams, match.teamAId);
  const teamBName = teamLabel(teams, match.teamBId);
  const teamAResult: "WIN" | "LOSS" | null = match.winnerTeamId
    ? match.winnerTeamId === match.teamAId ? "WIN" : "LOSS"
    : null;
  const teamBResult: "WIN" | "LOSS" | null = match.winnerTeamId
    ? match.winnerTeamId === match.teamBId ? "WIN" : "LOSS"
    : null;
  const hasScore = match.teamAScore !== null || match.teamBScore !== null;
  const displayStatusLabel = matchStatusLabel(isMatchLive(match) ? "live" : match.status);
  const pomPlayer = players.find((p) => p.id === match.officialPomPlayerId);
  // Snapshot once per dynamic request; the client receives the same cutoff as the predictions page.
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();

  const activeSetCard = activeSet ? (
    <Suspense fallback={<MatchSetSkeleton />}>
      <SetDetailContent matchId={matchId} setId={activeSet.id} embedded />
    </Suspense>
  ) : (
    <div className="rounded-lg border border-dashed border-[var(--ui-border)] p-4 text-sm text-[var(--ui-muted)]">
      <Copy source={"세트 데이터가 아직 연결되지 않았습니다."} />
    </div>
  );

  const poll = (
    <section aria-label={copyText("LP 승부예측")}>
      <PredictionMatchBar match={match} teamA={teamA} teamB={teamB} bets={predictionMarket.bets} markets={predictionMarket.markets} currentUserId={currentUser?.id} balance={predictionMarket.balance} now={now} />
    </section>
  );
  // "preview" 탭에서만 필요한 전체 매치/세트 히스토리는 그 탭일 때만 조회한다.
  // "data" 탭이 기본인 완료된 경기가 대다수라 이 전체 스캔을 매 요청 무조건 돌리면 낭비다.
  let previewMatches: Match[] = [];
  let previewSets: SetResult[] = [];
  let previewPlayerStats: PlayerStatLine[] = [];
  let powerRankings: MatchPowerRankings = { status: "error", sourceUrl: "https://lolesports.com/en-US/gpr", teams: [] };
  let previewPredictions: StoredPreviewPrediction[] = [];
  let previewVisuals: { teamA: BriefingTeamVisuals; teamB: BriefingTeamVisuals } | null = null;
  let previewChampions: Champion[] = [];
  let previewDragonEvents: DragonEvent[] = [];
  let previewFirstObjectives: SetFirstObjectives[] = [];
  if (activeTab === "preview" && hasResolvedPreviewTeams) {
    [previewMatches, previewSets, previewPredictions] = await Promise.all([getMatches(), getSets(), getStoredPreviewPredictions().catch((error) => {
      console.warn("[match-ai-preview] 적중률 조회 실패", error);
      return [];
    })]);
    const sample = matchBriefingSample(match, previewMatches, previewSets);
    previewPlayerStats = await getPlayerBenchmarkStatLines(sample.setIds);
    const supplemented = await getStoredMatchBriefingData(match, teams, players, {
      matches: previewMatches, sets: previewSets, playerStats: previewPlayerStats,
    });
    previewMatches = supplemented.matches;
    previewSets = supplemented.sets;
    previewPlayerStats = supplemented.playerStats;
    powerRankings = supplemented.powerRankings;
    const visuals = buildMatchBriefingVisuals(match, previewMatches, previewSets, previewPlayerStats);
    previewVisuals = visuals;
    [previewChampions, previewFirstObjectives, previewDragonEvents] = await Promise.all([
      getChampions().then(pickerChampions),
      getSetFirstObjectives([...visuals.teamA.setIds, ...visuals.teamB.setIds]).catch((error) => {
        console.warn("[match-ai-preview] 첫 오브젝트 조회 실패", error);
        return [];
      }),
      getDragonEvents([...visuals.teamA.setIds, ...visuals.teamB.setIds], previewSets).catch((error) => {
        console.warn("[match-ai-preview] 드래곤 이벤트 조회 실패", error);
        return [];
      }),
    ]);
  }
  // "rating" 탭 선수 카드에 세트에서 픽한 챔피언 아이콘을 보여주기 위함 — 다른 탭은 필요 없다.
  const ratingChampions: Champion[] = activeTab === "rating" ? await getChampions() : [];
  const aiPreview = activeTab === "preview" && hasResolvedPreviewTeams
      ? await getMatchAiPreview({
          match,
          tournament,
          stage,
          teams,
          matches: previewMatches,
          sets: previewSets,
          tournaments,
          players,
          playerStats: previewPlayerStats,
        })
    : null;
  const videoId = match.vodUrl ? youtubeVideoIdFromUrl(match.vodUrl) : null;
  // 예정 경기의 프리뷰를 검색과 답변 엔진이 분석 글로 읽도록 구조화 데이터에 싣는다.
  const previewLine = aiPreview && match.status !== "completed"
    ? (aiPreview.oneLiner ?? (aiPreview.source === "ai" ? aiPreview.summary : null))?.replace(/\s+/g, " ").trim() || null
    : null;
  return (
    <main className="layout-wide match-detail-page flex flex-col gap-5 pb-12 pt-5 text-[var(--ui-text)]">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "SportsEvent",
          name: `${teamAName} vs ${teamBName}`,
          sport: "League of Legends",
          startDate: match.matchDate,
          eventStatus: "https://schema.org/EventScheduled",
          url: `${siteBaseUrl()}${matchHref(match)}`,
          ...(match.venue ? { location: { "@type": "Place", name: match.venue } } : {}),
          ...(tournament ? { superEvent: { "@type": "SportsEvent", name: tournament.name } } : {}),
          competitor: [
            { "@type": "SportsTeam", name: teamAName },
            { "@type": "SportsTeam", name: teamBName },
          ],
          ...(previewLine ? {
            description: previewLine,
            subjectOf: {
              "@type": "AnalysisNewsArticle",
              headline: `${teamAName} vs ${teamBName} 프리뷰`,
              description: previewLine,
              ...(aiPreview?.watchPoints.length ? { articleBody: aiPreview.watchPoints.join(" ") } : {}),
              ...(aiPreview?.generatedAt ? { datePublished: aiPreview.generatedAt, dateModified: aiPreview.generatedAt } : {}),
              inLanguage: "ko",
              url: `${siteBaseUrl()}${matchHref(match)}`,
              author: { "@type": "Organization", name: "MINION", url: siteBaseUrl() },
              publisher: { "@type": "Organization", name: "MINION", url: siteBaseUrl(), logo: `${siteBaseUrl()}/icon.png` },
            },
          } : {}),
        }}
      />
      <AutoAdContent enabled={hasAdContent} />
      <MatchResultSeen matchId={match.id} finished={isMatchFinished(match)} />
      {/*
        스포일러 게이트는 목록/홈처럼 무심코 점수를 보게 되는 화면용이다. 특정 매치 상세로
        직접 들어온 사용자는 그 결과를 보려고 온 것이므로 여기서는 가리지 않고 바로 보여준다.

        페이지 제목 역할까지 이 카드가 겸한다. 별도 PageHeader를 두면 팀명이 카드와 그대로
        겹치고, 남는 건 400 weight 한 줄뿐이라 아래 스코어에 눌려 헤더가 없느니만 못했다.
      */}
      <div className="flex flex-col gap-2">
        <section className="mobile-full-bleed overflow-hidden rounded-md border-0 md:mx-0 md:border md:border-[var(--ui-border)]" aria-label={copyText("매치 요약")}>
          <h1 className="sr-only">{`${teamAName} vs ${teamBName}`}</h1>

          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-4 py-2 text-[13px] font-medium text-[var(--ui-muted)] sm:px-6">
            <span className="min-w-0 truncate text-left text-[var(--ui-ink)]">
              <span className="sm:hidden">{compactMatchTournamentName(tournament?.name ?? "대회 미지정")}</span>
              <span className="hidden sm:inline">{tournament?.name ?? <Copy source={"대회 미지정"} />}</span>
            </span>
            {pomPlayer ? (
              <PlayerHighlight label="POM" player={pomPlayer} />
            ) : (
              <span className="rounded-full bg-[var(--ui-ink)] px-2.5 py-1 text-[13px] font-medium text-[var(--ui-surface)]">
                <Copy source={displayStatusLabel} />
              </span>
            )}
            <span className="min-w-0 truncate text-right">
              <span className="sm:hidden">{compactMatchStageName(stage?.name ?? "스테이지 미지정", tournament)}</span>
              <span className="hidden sm:inline">{matchStageLabel(stage?.name ?? "스테이지 미지정", tournament)}</span>
              {" · "}BO{match.bestOf ?? "-"}
            </span>
          </div>

          <div className="mx-auto grid w-full max-w-[720px] min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-4 py-3 sm:gap-5 sm:px-6 sm:py-4">
            <CompactTeamBlock team={teamA} teamName={teamAName} />

            <div className="flex min-w-[5.5rem] shrink-0 flex-col items-center px-1 sm:min-w-[7rem]">
              {hasScore ? (
                <>
                  <div className="flex items-center gap-2 rounded-xl bg-[var(--ui-ink)] px-3.5 py-2 text-[25px] font-black leading-none text-[var(--ui-surface)] shadow-sm tabular-nums sm:text-[30px]">
                    <LiveMatchScoreBox
                      key={match.id}
                      matchId={match.id}
                      initialTeamAScore={match.teamAScore}
                      initialTeamBScore={match.teamBScore}
                      teamALoser={teamAResult === "LOSS"}
                      teamBLoser={teamBResult === "LOSS"}
                      poll={match.status !== "completed"}
                    />
                  </div>
                  <span className="mt-1 text-[13px] font-medium text-[var(--ui-muted)]"><MatchDateTime value={match.matchDate} /></span>
                </>
              ) : (
                <>
                  <span className="rounded-xl bg-[var(--ui-ink)] px-4 py-2 text-xl font-black leading-none text-[var(--ui-surface)] shadow-sm sm:text-[28px]">VS</span>
                  <span className="mt-1 text-[13px] font-medium text-[var(--ui-muted)]"><MatchDateTime value={match.matchDate} /></span>
                </>
              )}
            </div>

            <CompactTeamBlock align="right" team={teamB} teamName={teamBName} />
          </div>
        </section>
      </div>

      <TabNav activeTab={activeTab} activeSet={activeSet} sets={matchSets} showLive={match.status !== "completed"} />

      {activeTab === "preview" && aiPreview && previewVisuals ? (
        <MatchPreview
          match={match}
          teams={teams}
          players={players}
          champions={previewChampions}
          matches={previewMatches.filter((item) => !item.id.startsWith("leaguepedia-match:"))}
          styles={buildTeamStyles(match, previewMatches, previewSets, previewPlayerStats)}
          visuals={previewVisuals}
          championPriority={buildChampionPriority([previewVisuals.teamA, previewVisuals.teamB], previewPlayerStats)}
          dragonEvents={previewDragonEvents}
          leagueRecord={buildLeagueSetRecord({ match, teams, matches: previewMatches, sets: previewSets, tournaments })}
          accuracy={buildMatchPreviewAccuracy(previewPredictions, previewMatches, tournaments, tournament?.season ?? new Date(match.matchDate).getUTCFullYear())}
          powerRankings={powerRankings}
          records={buildMatchPreviewRecords({ match, matches: previewMatches, sets: previewSets, tournaments, firstObjectives: previewFirstObjectives })}
          poll={poll}
          share={<ShareButton title={copyText("{0} vs {1} 승부예측", [teamAName, teamBName])} path={matchHref(match)} />}
          aiPreview={aiPreview}
        />
      ) : null}

      {activeTab === "live" ? (
        <LiveMatchFeed matchId={match.id} teamA={teamA} teamB={teamB} />
      ) : null}

      {activeTab === "data" ? (
        <section className="-mt-5 flex flex-col gap-4" aria-label={copyText("세트 데이터")}>
          <SetSelector sets={matchSets} activeSet={activeSet} />
          {activeSetCard}
        </section>
      ) : null}

      {activeTab === "rating" ? (
        <div className="-mt-5 flex flex-col gap-2.5">
          <MatchRatingPanel
            matchId={match.id}
            routeMatchId={match.id}
            set={activeSet}
            sets={matchSets}
            teams={teams}
            players={players}
            playerStatLines={matchPlayerStatLines}
            ownRatings={ownRatings}
            ratingSummary={ratingSummary}
            reviewPage={reviewPage}
            champions={ratingChampions}
            isLoggedIn={Boolean(currentUser)}
            currentUserId={currentUser?.id}
          />
        </div>
      ) : null}

      {activeTab === "video" ? (
        <section
          className="mobile-full-bleed mobile-surface-media rounded-md border border-border bg-surface p-3 md:mx-0"
          aria-labelledby="match-video"
        >
          <h2 id="match-video" className="home-section-title text-[length:var(--ui-title-size)]">
            <Copy source={"영상"} />
          </h2>
          {match.vodUrl || setVods.length > 0 ? (
            <div className="mt-3 flex flex-col gap-2.5">
              {match.vodUrl ? (
                <Link
                  href={match.vodUrl}
                  className="flex flex-col gap-2.5 text-[15px] font-bold text-accent"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {videoId ? (
                    <span className="relative block aspect-video overflow-hidden rounded-xl bg-black">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={youtubeThumbnailUrl(videoId)} alt="" className="h-full w-full object-cover" />
                      <span className="absolute inset-0 grid place-items-center text-white">
                        <Play aria-hidden="true" className="h-14 w-14 fill-white" />
                      </span>
                    </span>
                  ) : null}
                  <Copy source={"원본 영상 열기"} />
                </Link>
              ) : null}
              {setVods.length > 0 ? <SetVodPlayer vods={setVods} matchName={match.name} /> : null}
            </div>
          ) : (
            <p className="mt-3 rounded-md border border-dashed border-border p-3 text-sm text-muted">
              <Copy source={"아직 연결된 영상 URL이 없습니다."} />
            </p>
          )}
        </section>
      ) : null}

      <AdSlot
        enabled={hasAdContent}
        placement="horizontal"
        className="h-[60px] xl:h-[90px]"
      />
    </main>
  );
}
