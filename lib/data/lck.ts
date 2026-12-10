import { compactTournamentName } from "@/packages/contracts/src/tournament-label";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { vodEmbedUrlFor } from "@/lib/sync/lolesports-vods";
import { canQuerySupabase, createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  BracketStage,
  Champion,
  CommunityPost,
  FanMatchPrediction,
  FanRating,
  InstagramStory,
  HomeHeroSlide,
  Match,
  MatchVod,
  Player,
  PlayerCareerHistory,
  PlayerSocialPost,
  PlayerVideo,
  PlayerStatLine,
  SetPickBan,
  SetResult,
  SetStatus,
  Stage,
  Team,
  TeamIdentityHistory,
  TeamSocialPost,
  TeamAward,
  TeamStanding,
  TeamVideo,
  Tournament,
} from "@/lib/types";
import { normalizeSetStatus } from "@/lib/set-status";
import { findProfanity } from "@/lib/community/content-filter";
import { DEFAULT_TIER, type Tier } from "@/lib/rank/config";
import { getPublicRankProfiles } from "@/lib/rank/public-profile";
import { normalizeYoutubeVideo } from "@/lib/youtube";
import { collectCountedKeysetPages, mapWithConcurrency } from "@/lib/data/paged-read";
import { ADMIN_PAGE_SIZE, readAdminPage } from "@/lib/data/admin-pagination";

type TeamRow = {
  id: string;
  slug: string;
  name: string;
  short_name: string;
  logo_url: string | null;
  logo_white_url: string | null;
  use_white_logo_on_dark?: boolean | null;
  profile_image_url?: string | null;
  background_url: string | null;
  primary_color: string;
  secondary_color: string;
  fan_site_host: string | null;
  official_homepage_url: string | null;
  official_youtube_url: string | null;
  official_x_url: string | null;
  official_instagram_url: string | null;
  leaguepedia_page: string | null;
  source_team_id: string | null;
  is_lck_team: boolean | null;
  region: string | null;
  imported_scope: Team["importedScope"] | null;
  is_active: boolean | null;
  head_coach: string | null;
  coaches: string | null;
  global_power_rank: number | null;
  popularity: number | null;
  search_aliases: string[] | null;
};

type TeamIdentityHistoryRow = {
  id: string;
  team_id: string;
  name: string;
  short_name: string;
  slug: string;
  logo_url: string | null;
  sponsor_name: string | null;
  effective_from: string;
  effective_to: string | null;
  note: string | null;
};

type PlayerRow = {
  id: string;
  slug: string;
  name: string;
  real_name: string | null;
  team_id: string | null;
  position: Player["position"];
  profile_image_url: string | null;
  stream_url: string | null;
  twitter_url: string | null;
  instagram_url: string | null;
  youtube_url: string | null;
  facebook_url: string | null;
  discord_url: string | null;
  solo_queue_account: string | null;
  contract_expiry: string | null;
  is_starter: boolean | null;
  is_lck_player: boolean | null;
  imported_scope: Player["importedScope"] | null;
  is_active: boolean | null;
  retired_at: string | null;
  leaguepedia_page: string | null;
  source_player_id: string | null;
  search_aliases: string[] | null;
};

// Public list queries are among the most frequently requested endpoints. Keep the
// projection explicit so newly added/internal columns do not silently increase
// every response and Supabase Database Egress.
const TEAM_COLUMNS =
  "id, slug, name, short_name, logo_url, logo_white_url, use_white_logo_on_dark, profile_image_url, background_url, primary_color, secondary_color, fan_site_host, official_homepage_url, official_youtube_url, official_x_url, official_instagram_url, leaguepedia_page, source_team_id, is_lck_team, region, imported_scope, is_active, head_coach, coaches, global_power_rank, popularity, search_aliases";
const PLAYER_COLUMNS =
  "id, slug, name, real_name, team_id, position, profile_image_url, stream_url, twitter_url, instagram_url, youtube_url, facebook_url, discord_url, solo_queue_account, contract_expiry, is_starter, is_lck_player, imported_scope, is_active, retired_at, leaguepedia_page, source_player_id, search_aliases";
const TEAM_STANDING_COLUMNS =
  "id, tournament_id, team_id, rank, wins, losses, set_diff, win_rate, kda, kills, deaths, assists";
const PLAYER_CAREER_HISTORY_COLUMNS =
  "id, player_id, team_id, team_name, position, start_date, end_date, notes";
// mapMatch 가 읽는 컬럼만. created_at / vod_thumbnail_url / start_notification_sent_at 등 내부용은 제외.
const MATCH_COLUMNS =
  "id, tournament_id, stage_id, name, match_date, status, team_a_id, team_b_id, team_a_score, team_b_score, best_of, winner_team_id, official_pom_player_id, leaguepedia_match_id, lolesports_match_id, venue, vod_url, bracket_side, bracket_order, advances_to_match_id, group_index";

type ChampionRow = {
  id: string;
  slug: string;
  name: string;
  image_url: string | null;
  ddragon_id: string | null;
  ddragon_key: string | null;
  ddragon_version: string | null;
};

type SetPickBanRow = {
  id: string;
  set_id: string;
  phase: string;
  action_type: SetPickBan["actionType"];
  order_index: number;
  team_id: string | null;
  champion_id: string | null;
  side: SetPickBan["side"] | null;
};

type SetPlayerStatsRow = {
  set_id: string;
  player_id: string;
  team_id: string;
  position: PlayerStatLine["position"];
  champion_id: string | null;
  champion_level?: number | null;
  kills: number;
  deaths: number;
  assists: number;
  cs: number;
  gold: number;
  damage_to_champions: number;
  vision_score: number;
  dpm?: number | null;
  damage_share?: number | null;
  vision_score_per_minute?: number | null;
  cs_per_minute?: number | null;
  gold_diff_at_10?: number | null;
  xp_diff_at_10?: number | null;
  cs_diff_at_10?: number | null;
  gold_diff_at_15?: number | null;
  xp_diff_at_15?: number | null;
  cs_diff_at_15?: number | null;
  item0?: number | null;
  item1?: number | null;
  item2?: number | null;
  item3?: number | null;
  item4?: number | null;
  item5?: number | null;
  item6?: number | null;
  spell0?: number | null;
  spell1?: number | null;
  rune0?: number | null;
  rune1?: number | null;
  role_bound_item?: number | null;
  full_rune_names?: string[] | null;
  sets?:
    | { duration_seconds: number | null; patch: string | null }
    | Array<{ duration_seconds: number | null; patch: string | null }>
    | null;
};

type MatchRow = {
  id: string;
  tournament_id: string | null;
  stage_id: string | null;
  name: string;
  match_date: string;
  status: Match["status"];
  team_a_id: string | null;
  team_b_id: string | null;
  team_a_score: number | null;
  team_b_score: number | null;
  best_of?: number | null;
  winner_team_id?: string | null;
  official_pom_player_id: string | null;
  leaguepedia_match_id?: string | null;
  lolesports_match_id?: string | null;
  venue?: string | null;
  vod_url?: string | null;
  bracket_side?: "upper" | "lower" | null;
  bracket_order?: number | null;
  advances_to_match_id?: string | null;
  group_index?: number | null;
};

type TournamentRow = {
  id: string;
  name: string;
  season: number;
  category: string;
  split?: string | null;
  region?: string | null;
  league?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  source?: string | null;
  source_tournament_id?: string | null;
};

type StageRow = {
  id: string;
  tournament_id: string;
  bracket_stage_id: string;
  name: string;
  order_index: number;
};

type BracketStageRow = {
  id: string;
  tournament_id: string;
  name: string;
  order_index: number;
  display_mode: string;
};

type SetRow = {
  id: string;
  match_id: string;
  set_number: number;
  status?: SetStatus | null;
  winner_team_id: string | null;
  result_recorded_at?: string | null;
  blue_team_id: string | null;
  red_team_id: string | null;
  duration_seconds: number | null;
  blue_kills: number | null;
  red_kills: number | null;
  blue_gold: number | null;
  red_gold: number | null;
  blue_dragons: number | null;
  red_dragons: number | null;
  blue_clouds?: number | null;
  red_clouds?: number | null;
  blue_infernals?: number | null;
  red_infernals?: number | null;
  blue_mountains?: number | null;
  red_mountains?: number | null;
  blue_oceans?: number | null;
  red_oceans?: number | null;
  blue_hextechs?: number | null;
  red_hextechs?: number | null;
  blue_chemtechs?: number | null;
  red_chemtechs?: number | null;
  blue_elders?: number | null;
  red_elders?: number | null;
  blue_rift_heralds?: number | null;
  red_rift_heralds?: number | null;
  blue_void_grubs?: number | null;
  red_void_grubs?: number | null;
  blue_barons: number | null;
  red_barons: number | null;
  blue_towers: number | null;
  red_towers: number | null;
  patch?: string | null;
  leaguepedia_game_id?: string | null;
  riot_match_id?: string | null;
  riot_platform_game_id?: string | null;
};

type TeamSocialPostRow = {
  id: string;
  team_id: string;
  platform: TeamSocialPost["platform"];
  title: string;
  content: string | null;
  source_url: string;
  thumbnail_url: string | null;
  published_at: string | null;
};

type TeamVideoRow = {
  id: string;
  team_id: string;
  platform: TeamVideo["platform"];
  title: string;
  video_url: string;
  youtube_video_id?: string | null;
  embed_url?: string | null;
  thumbnail_url: string | null;
  published_at: string | null;
  view_count: number;
  is_new?: boolean | null;
  first_seen_at?: string | null;
  last_seen_at?: string | null;
};

type HomeHeroSlideRow = {
  id: string;
  title: string;
  image_url: string;
  link_url: string | null;
  order_index: number;
  is_active: boolean;
  created_at: string;
};

type PlayerVideoRow = {
  id: string;
  player_id: string;
  team_id: string | null;
  platform: PlayerVideo["platform"];
  title: string;
  video_url: string;
  youtube_video_id?: string | null;
  embed_url?: string | null;
  thumbnail_url: string | null;
  published_at: string | null;
  view_count: number;
  is_new?: boolean | null;
  first_seen_at?: string | null;
  last_seen_at?: string | null;
};

type CommunityPostRow = {
  id: string;
  board_type: string;
  site_scope: CommunityPost["siteScope"];
  team_id: string | null;
  title: string;
  content: string;
  like_count: number;
  comment_count: number;
  view_count: number;
  created_at: string;
};

type FanRatingRow = {
  id: string;
  set_id: string;
  match_id: string;
  player_id: string;
  team_id: string;
  rating: number;
  review: string | null;
  created_at: string;
  author_id: string | null;
  blinded_at: string | null;
};

export type FanPogVote = {
  id: string;
  setId: string;
  matchId: string;
  playerId: string;
  teamId: string;
  createdAt: string;
};

type FanPogVoteRow = {
  id: string;
  set_id: string;
  match_id: string;
  player_id: string;
  team_id: string;
  created_at: string;
};

type FanMatchPredictionRow = {
  id: string;
  match_id: string;
  team_id: string;
  voter_key: string;
  created_at: string;
};

async function fromSupabase<T>(query: () => Promise<T>, emptyValue: T) {
  if (!canQuerySupabase()) {
    return emptyValue;
  }

  return query();
}

function mapTeam(row: TeamRow): Team {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    shortName: row.short_name,
    logoUrl: row.logo_url ?? "",
    logoWhiteUrl: row.logo_white_url ?? "",
    useWhiteLogoOnDark: row.use_white_logo_on_dark ?? false,
    profileImageUrl: row.profile_image_url ?? "",
    backgroundUrl: row.background_url ?? "",
    primaryColor: row.primary_color,
    secondaryColor: row.secondary_color,
    fanSiteHost: row.fan_site_host ?? "",
    officialHomepageUrl: row.official_homepage_url ?? "",
    officialYoutubeUrl: row.official_youtube_url ?? "",
    officialXUrl: row.official_x_url ?? "",
    officialInstagramUrl: row.official_instagram_url ?? "",
    leaguepediaPage: row.leaguepedia_page ?? "",
    sourceTeamId: row.source_team_id ?? "",
    isLckTeam: row.is_lck_team ?? true,
    region: row.region ?? null,
    importedScope: row.imported_scope ?? "lck",
    isActive: row.is_active ?? true,
    headCoach: row.head_coach ?? null,
    coaches: row.coaches ?? null,
    globalPowerRank: row.global_power_rank ?? null,
    popularity: row.popularity ?? 0,
    searchAliases: row.search_aliases ?? [],
  };
}

function mapTeamIdentityHistory(row: TeamIdentityHistoryRow): TeamIdentityHistory {
  return {
    id: row.id,
    teamId: row.team_id,
    name: row.name,
    shortName: row.short_name,
    slug: row.slug,
    logoUrl: row.logo_url ?? "",
    sponsorName: row.sponsor_name ?? undefined,
    effectiveFrom: row.effective_from,
    effectiveTo: row.effective_to ?? undefined,
    note: row.note ?? undefined,
  };
}

function mapPlayer(row: PlayerRow): Player {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    realName: row.real_name ?? "",
    teamId: row.team_id ?? "",
    position: row.position,
    profileImageUrl: row.profile_image_url ?? "",
    streamUrl: row.stream_url ?? undefined,
    twitterUrl: row.twitter_url ?? undefined,
    instagramUrl: row.instagram_url ?? undefined,
    youtubeUrl: row.youtube_url ?? undefined,
    facebookUrl: row.facebook_url ?? undefined,
    discordUrl: row.discord_url ?? undefined,
    soloQueueAccount: row.solo_queue_account ?? undefined,
    contractExpiry: row.contract_expiry ?? null,
    isStarter: row.is_starter ?? false,
    isLckPlayer: row.is_lck_player ?? true,
    importedScope: row.imported_scope ?? "lck",
    isActive: row.is_active ?? true,
    retiredAt: row.retired_at ?? null,
    leaguepediaPage: row.leaguepedia_page ?? undefined,
    sourcePlayerId: row.source_player_id ?? undefined,
    searchAliases: row.search_aliases ?? [],
  };
}

function mapChampion(row: ChampionRow): Champion {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    imageUrl: row.image_url ?? undefined,
    ddragonId: row.ddragon_id ?? undefined,
    ddragonKey: row.ddragon_key ?? undefined,
    ddragonVersion: row.ddragon_version ?? undefined,
  };
}

function mapMatch(row: MatchRow): Match {
  return {
    id: row.id,
    tournamentId: row.tournament_id ?? "",
    stageId: row.stage_id ?? "",
    name: row.name,
    matchDate: row.match_date,
    status: row.status,
    teamAId: row.team_a_id ?? "",
    teamBId: row.team_b_id ?? "",
    teamAScore: row.team_a_score,
    teamBScore: row.team_b_score,
    bestOf: row.best_of ?? null,
    winnerTeamId: row.winner_team_id ?? null,
    officialPomPlayerId: row.official_pom_player_id,
    leaguepediaMatchId: row.leaguepedia_match_id ?? null,
    lolesportsMatchId: row.lolesports_match_id ?? null,
    venue: row.venue ?? null,
    vodUrl: row.vod_url ?? null,
    bracketSide: row.bracket_side ?? null,
    bracketOrder: row.bracket_order ?? null,
    advancesToMatchId: row.advances_to_match_id ?? null,
    groupIndex: row.group_index ?? 0,
  };
}

function mapTournament(row: TournamentRow): Tournament {
  return {
    id: row.id,
    name: compactTournamentName(row.name),
    season: row.season,
    category: row.category,
    split: row.split ?? null,
    region: row.region ?? null,
    league: row.league ? compactTournamentName(row.league) : null,
    startDate: row.start_date ?? null,
    endDate: row.end_date ?? null,
    source: row.source ?? null,
    sourceTournamentId: row.source_tournament_id ?? null,
  };
}

function mapStage(row: StageRow): Stage {
  return {
    id: row.id,
    tournamentId: row.tournament_id,
    bracketStageId: row.bracket_stage_id,
    name: row.name,
    orderIndex: row.order_index,
  };
}

function mapBracketStage(row: BracketStageRow): BracketStage {
  return {
    id: row.id,
    tournamentId: row.tournament_id,
    name: row.name,
    orderIndex: row.order_index,
    displayMode: row.display_mode === "standings" ? "standings" : "bracket",
  };
}

function mapSet(row: SetRow): SetResult {
  return {
    id: row.id,
    matchId: row.match_id,
    setNumber: row.set_number,
    status: normalizeSetStatus(row.status),
    winnerTeamId: row.winner_team_id,
    resultRecordedAt: row.result_recorded_at ?? null,
    blueTeamId: row.blue_team_id ?? "",
    redTeamId: row.red_team_id ?? "",
    durationSeconds: row.duration_seconds,
    blueKills: row.blue_kills,
    redKills: row.red_kills,
    blueGold: row.blue_gold,
    redGold: row.red_gold,
    blueDragons: row.blue_dragons,
    redDragons: row.red_dragons,
    blueClouds: row.blue_clouds ?? null,
    redClouds: row.red_clouds ?? null,
    blueInfernals: row.blue_infernals ?? null,
    redInfernals: row.red_infernals ?? null,
    blueMountains: row.blue_mountains ?? null,
    redMountains: row.red_mountains ?? null,
    blueOceans: row.blue_oceans ?? null,
    redOceans: row.red_oceans ?? null,
    blueHextechs: row.blue_hextechs ?? null,
    redHextechs: row.red_hextechs ?? null,
    blueChemtechs: row.blue_chemtechs ?? null,
    redChemtechs: row.red_chemtechs ?? null,
    blueElders: row.blue_elders ?? null,
    redElders: row.red_elders ?? null,
    blueRiftHeralds: row.blue_rift_heralds ?? null,
    redRiftHeralds: row.red_rift_heralds ?? null,
    blueVoidGrubs: row.blue_void_grubs ?? null,
    redVoidGrubs: row.red_void_grubs ?? null,
    blueBarons: row.blue_barons,
    redBarons: row.red_barons,
    blueTowers: row.blue_towers,
    redTowers: row.red_towers,
    patch: row.patch ?? null,
    leaguepediaGameId: row.leaguepedia_game_id ?? null,
    riotMatchId: row.riot_match_id ?? null,
    riotPlatformGameId: row.riot_platform_game_id ?? null,
  };
}

function mapCommunityPost(row: CommunityPostRow): CommunityPost {
  return {
    id: row.id,
    boardType: row.board_type,
    siteScope: row.site_scope,
    teamId: row.team_id ?? undefined,
    title: row.title,
    content: row.content,
    likeCount: row.like_count,
    commentCount: row.comment_count,
    viewCount: row.view_count,
    createdAt: row.created_at,
  };
}

function mapTeamVideo(row: TeamVideoRow): TeamVideo {
  const normalized = normalizeYoutubeVideo({
    videoUrl: row.video_url,
    youtubeVideoId: row.youtube_video_id,
    embedUrl: row.embed_url,
    thumbnailUrl: row.thumbnail_url,
  });

  return {
    id: row.id,
    teamId: row.team_id,
    platform: row.platform,
    title: row.title,
    videoUrl: row.video_url,
    youtubeVideoId: normalized.youtubeVideoId ?? undefined,
    embedUrl: normalized.embedUrl,
    thumbnailUrl: normalized.thumbnailUrl,
    publishedAt: row.published_at ?? "",
    viewCount: row.view_count,
    isNew: row.is_new ?? false,
    firstSeenAt: row.first_seen_at ?? undefined,
    lastSeenAt: row.last_seen_at ?? undefined,
  };
}

function mapHomeHeroSlide(row: HomeHeroSlideRow): HomeHeroSlide {
  return {
    id: row.id,
    title: row.title,
    imageUrl: row.image_url,
    linkUrl: row.link_url ?? undefined,
    orderIndex: row.order_index,
    isActive: row.is_active,
    createdAt: row.created_at,
  };
}

function mapPlayerVideo(row: PlayerVideoRow): PlayerVideo {
  const normalized = normalizeYoutubeVideo({
    videoUrl: row.video_url,
    youtubeVideoId: row.youtube_video_id,
    embedUrl: row.embed_url,
    thumbnailUrl: row.thumbnail_url,
  });

  return {
    id: row.id,
    playerId: row.player_id,
    teamId: row.team_id ?? "",
    platform: row.platform,
    title: row.title,
    videoUrl: row.video_url,
    youtubeVideoId: normalized.youtubeVideoId ?? undefined,
    embedUrl: normalized.embedUrl,
    thumbnailUrl: normalized.thumbnailUrl,
    publishedAt: row.published_at ?? "",
    viewCount: row.view_count,
    isNew: row.is_new ?? false,
    firstSeenAt: row.first_seen_at ?? undefined,
    lastSeenAt: row.last_seen_at ?? undefined,
  };
}

function mapFanRating(
  row: FanRatingRow,
  authorNickname: string | null = null,
  authorProfileImageUrl: string | null = null,
  authorTier: Tier = DEFAULT_TIER,
): FanRating {
  return {
    id: row.id,
    setId: row.set_id,
    matchId: row.match_id,
    playerId: row.player_id,
    teamId: row.team_id,
    rating: Number(row.rating),
    review: row.blinded_at || findProfanity(row.review ?? "") ? "" : row.review ?? "",
    createdAt: row.created_at,
    authorId: row.author_id,
    authorNickname,
    authorProfileImageUrl,
    authorTier,
    honorCount: 0,
    dislikeCount: 0,
  };
}

export async function getFanRatingReactionStates(
  ratingIds: string[],
  userId: string,
): Promise<Record<string, "honor" | "dislike">> {
  if (ratingIds.length === 0) return {};

  const pages = await mapWithConcurrency(setIdChunks([...new Set(ratingIds)]), 4, async (ids) => {
    const { data, error } = await createSupabaseAdminClient()
      .from("fan_rating_reactions").select("rating_id, kind")
      .in("rating_id", ids as string[]).eq("user_id", userId);
    if (error) throw error;
    return data ?? [];
  });
  const data = pages.flat();

  return Object.fromEntries(
    ((data ?? []) as { rating_id: string; kind: "honor" | "dislike" }[]).map((row) => [
      row.rating_id,
      row.kind,
    ]),
  );
}

async function mapFanRatingsWithAuthors(rows: FanRatingRow[]): Promise<FanRating[]> {
  const authorIds = [...new Set(rows.flatMap((row) => (row.author_id ? [row.author_id] : [])))];
  const ratingIds = rows.map((row) => row.id);
  // Large IN filters overflow HTTP headers (606 IDs already make a 24KB URL).
  const ratingIdChunks: string[][] = [];
  for (let index = 0; index < ratingIds.length; index += 100) {
    ratingIdChunks.push(ratingIds.slice(index, index + 100));
  }
  const [profiles, reactionPages] = await Promise.all([
    authorIds.length > 0 ? getPublicRankProfiles(authorIds) : Promise.resolve(new Map()),
    mapWithConcurrency(ratingIdChunks, 4, async (ids) => {
      const { data, error } = await createSupabaseAdminClient().rpc("read_rating_reactions", { p_rating_ids: ids });
      if (error) throw error;
      return (data ?? []) as { rating_id: string; honor_count: number; dislike_count: number }[];
    }),
  ]);

  const counts = new Map<string, { honor: number; dislike: number }>();
  for (const reaction of reactionPages.flat()) {
    counts.set(reaction.rating_id, { honor: Number(reaction.honor_count), dislike: Number(reaction.dislike_count) });
  }
  return rows.map((row) => {
    const profile = row.author_id ? profiles.get(row.author_id) : undefined;
    const rating = mapFanRating(row, profile?.nickname ?? null, profile?.profileImageUrl ?? null, profile?.tier);
    const count = counts.get(row.id) ?? { honor: 0, dislike: 0 };
    return { ...rating, honorCount: count.honor, dislikeCount: count.dislike };
  });
}

async function getTeamStandingsBase(tournamentId?: string): Promise<TeamStanding[]> {
  return fromSupabase(async () => {
    let query = createSupabaseServerClient()
      .from("team_standings")
      .select(TEAM_STANDING_COLUMNS)
      .order("rank", { ascending: true });

    if (tournamentId) {
      query = query.eq("tournament_id", tournamentId);
    }

    const { data, error } = await query;
    if (error) throw error;

    return (data as {
      id: string;
      tournament_id: string;
      team_id: string;
      rank: number;
      wins: number;
      losses: number;
      set_diff: number;
      win_rate: number | null;
      kda: number | null;
      kills: number;
      deaths: number;
      assists: number;
    }[]).map((row) => ({
      id: row.id,
      tournamentId: row.tournament_id,
      teamId: row.team_id,
      rank: row.rank,
      wins: row.wins,
      losses: row.losses,
      setDiff: row.set_diff,
      winRate: row.win_rate,
      kda: row.kda,
      kills: row.kills,
      deaths: row.deaths,
      assists: row.assists,
    }));
  }, []);
}

async function getTeamsBase() {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from("teams")
      .select(TEAM_COLUMNS)
      .eq("is_lck_team", true)
      .order("name", { ascending: true });

    if (error) {
      throw error;
    }

    return (data as TeamRow[]).map(mapTeam);
  }, []);
}

async function getAllTeamsBase() {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from("teams")
      .select(TEAM_COLUMNS)
      .order("name", { ascending: true });

    if (error) {
      throw error;
    }

    return (data as TeamRow[]).map(mapTeam);
  }, []);
}

async function getPlayerAwardsBase(playerName: string, playerId?: string): Promise<TeamAward[]> {
  return fromSupabase(async () => {
    const conditions = [`player_name.eq.${playerName}`];
    if (playerId) conditions.push(`player_id.eq.${playerId}`);

    const { data, error } = await createSupabaseServerClient()
      .from("team_awards")
      .select("*")
      .or(conditions.join(","))
      .order("year", { ascending: false });

    if (error) throw error;

    return (data as {
      id: string; team_id: string; year: number; tournament_name: string;
      award_type: string; player_id: string | null; player_name: string | null;
      notes: string | null; source: string; leaguepedia_page: string | null;
    }[]).map((row) => ({
      id: row.id, teamId: row.team_id, year: row.year,
      tournamentName: row.tournament_name,
      awardType: row.award_type as TeamAward["awardType"],
      playerId: row.player_id, playerName: row.player_name,
      notes: row.notes, source: row.source, leaguepediaPage: row.leaguepedia_page,
    }));
  }, []);
}

async function getTeamAwardsBase(teamId?: string): Promise<TeamAward[]> {
  return fromSupabase(async () => {
    let query = createSupabaseServerClient()
      .from("team_awards")
      .select("*")
      .order("year", { ascending: false })
      .order("tournament_name", { ascending: true });

    if (teamId) query = query.eq("team_id", teamId);

    const { data, error } = await query;
    if (error) throw error;

    return (data as {
      id: string;
      team_id: string;
      year: number;
      tournament_name: string;
      award_type: string;
      player_id: string | null;
      player_name: string | null;
      notes: string | null;
      source: string;
      leaguepedia_page: string | null;
    }[]).map((row) => ({
      id: row.id,
      teamId: row.team_id,
      year: row.year,
      tournamentName: row.tournament_name,
      awardType: row.award_type as TeamAward["awardType"],
      playerId: row.player_id,
      playerName: row.player_name,
      notes: row.notes,
      source: row.source,
      leaguepediaPage: row.leaguepedia_page,
    }));
  }, []);
}

async function getTeamsSortedByRankBase(): Promise<Team[]> {
  const [teams, standings] = await Promise.all([getTeams(), getTeamStandings()]);
  const rankMap = new Map(standings.map((s) => [s.teamId, s.rank]));
  return [...teams].sort((a, b) => {
    const ra = rankMap.get(a.id) ?? 9999;
    const rb = rankMap.get(b.id) ?? 9999;
    if (ra !== rb) return ra - rb;
    return a.name.localeCompare(b.name);
  });
}

async function getTeamByIdBase(id: string) {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from("teams")
      .select(TEAM_COLUMNS)
      .eq("id", id)
      .maybeSingle();

    if (error) {
      throw error;
    }

    return data ? mapTeam(data as TeamRow) : undefined;
  }, undefined);
}

async function getTeamBySlugBase(slug: string) {
  const teams = await getTeams();
  return teams.find((team) => team.slug === slug);
}

async function getTeamByFanSiteHostBase(host: string) {
  const teams = await getTeams();
  return teams.find((team) => team.fanSiteHost === host);
}

async function getTeamIdentityHistoriesBase(teamId?: string) {
  return fromSupabase(async () => {
    let query = createSupabaseServerClient()
      .from("team_identity_histories")
      .select("*")
      .order("effective_from", { ascending: false });
    if (teamId) query = query.eq("team_id", teamId);
    const { data, error } = await query;

    if (error) {
      throw error;
    }

    return (data as TeamIdentityHistoryRow[]).map(mapTeamIdentityHistory);
  }, []);
}

// 케스파컵은 2군도 함께 출전해서, 케스파컵 경기에만 출전 기록이 있는 선수는 선수 목록에서 제외한다.
// roster_players 뷰가 실제 출전 기록으로 이를 걸러낸다(마이그레이션 20260721110000).
const ROSTER_PLAYERS = "roster_players";
// LCK CL(챌린저스) 2군 로스터는 실제 LCK 경기 출전 기록이 있어도(콜업 등) 어드민이 2군으로
// 지정한 이상 공개 화면(선수 목록/팀 로스터)에는 노출하지 않는다 — roster_players 뷰의
// 출전 기록 기반 판정보다 이 스코프 태그를 우선한다.
const CHALLENGERS_SCOPE = "challengers";

async function getPlayersBase() {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from(ROSTER_PLAYERS)
      .select(PLAYER_COLUMNS)
      .eq("is_lck_player", true)
      .neq("imported_scope", CHALLENGERS_SCOPE)
      .neq("is_active", false)
      .order("name", { ascending: true });

    if (error) throw error;
    return (data as PlayerRow[]).map(mapPlayer);
  }, []);
}

async function getRetiredPlayersBase() {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from(ROSTER_PLAYERS)
      .select(PLAYER_COLUMNS)
      .eq("is_lck_player", true)
      .neq("imported_scope", CHALLENGERS_SCOPE)
      .eq("is_active", false)
      .order("name", { ascending: true });

    if (error) throw error;
    return (data as PlayerRow[]).map(mapPlayer);
  }, []);
}

async function getPlayersByTeamIdBase(teamId: string) {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from(ROSTER_PLAYERS)
      .select(PLAYER_COLUMNS)
      .eq("team_id", teamId)
      .neq("imported_scope", CHALLENGERS_SCOPE)
      .neq("is_active", false)
      .order("name", { ascending: true });

    if (error) throw error;
    return (data as PlayerRow[]).map(mapPlayer);
  }, []);
}

// 어드민 선수 관리 화면의 "2군" 토글 전용 — LCK CL(챌린저스) 로스터만 반환한다.
async function getChallengersPlayersBase() {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from("players")
      .select(PLAYER_COLUMNS)
      .eq("imported_scope", CHALLENGERS_SCOPE)
      .neq("is_active", false)
      .order("name", { ascending: true });

    if (error) throw error;
    return (data as PlayerRow[]).map(mapPlayer);
  }, []);
}

async function getPlayerCareerHistoriesBase(playerIds: string[]): Promise<PlayerCareerHistory[]> {
  if (playerIds.length === 0) return [];
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from("player_career_history")
      .select(PLAYER_CAREER_HISTORY_COLUMNS)
      .in("player_id", playerIds)
      .order("start_date", { ascending: false })
      .order("end_date", { ascending: false })
      .order("team_id", { ascending: false, nullsFirst: false });

    if (error) throw error;

    return (data as {
      id: string; player_id: string; team_id: string | null; team_name: string | null;
      position: string; start_date: string; end_date: string | null; notes: string | null;
    }[]).map((row) => ({
      id: row.id,
      playerId: row.player_id,
      teamId: row.team_id,
      teamName: row.team_name,
      position: row.position,
      startDate: row.start_date,
      endDate: row.end_date,
      notes: row.notes,
    }));
  }, []);
}

async function getAllPlayersBase() {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from("players")
      .select(PLAYER_COLUMNS)
      .order("name", { ascending: true });

    if (error) {
      throw error;
    }

    return (data as PlayerRow[]).map(mapPlayer);
  }, []);
}

async function getTournamentsBase() {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from("tournaments")
      .select(
        "id, name, season, category, split, region, league, start_date, end_date, source, source_tournament_id",
      )
      .order("start_date", { ascending: true, nullsFirst: false });

    if (error) {
      throw error;
    }

    return (data as TournamentRow[]).map(mapTournament);
  }, []);
}

async function getStagesBase(tournamentIds?: string[]) {
  if (tournamentIds?.length === 0) return [];
  return fromSupabase(async () => {
    let query = createSupabaseServerClient()
      .from("stages")
      .select("id, tournament_id, bracket_stage_id, name, order_index")
      .order("order_index", { ascending: true });
    if (tournamentIds) query = query.in("tournament_id", tournamentIds);
    const { data, error } = await query;

    if (error) {
      throw error;
    }

    return (data as StageRow[]).map(mapStage);
  }, []);
}

async function getBracketStagesBase(tournamentIds?: string[]) {
  if (tournamentIds?.length === 0) return [];
  return fromSupabase(async () => {
    let query = createSupabaseServerClient()
      .from("bracket_stages")
      .select("id, tournament_id, name, order_index, display_mode")
      .order("order_index", { ascending: true });
    if (tournamentIds) query = query.in("tournament_id", tournamentIds);
    const { data, error } = await query;

    if (error) {
      throw error;
    }

    return (data as BracketStageRow[]).map(mapBracketStage);
  }, []);
}

async function getPlayerBySlugBase(slug: string) {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient().from("players").select(PLAYER_COLUMNS).eq("slug", slug).maybeSingle();
    if (error) throw error;
    return data ? mapPlayer(data as PlayerRow) : undefined;
  }, undefined);
}

async function getPlayerByIdBase(id: string) {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from("players")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) throw error;
    return data ? mapPlayer(data as PlayerRow) : null;
  }, null);
}

async function getMatchesBase() {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from("matches")
      .select(MATCH_COLUMNS)
      .order("match_date", { ascending: true });

    if (error) {
      throw error;
    }

    return (data as MatchRow[]).map(mapMatch);
  }, []);
}

/** Restrict facts before reading them; page collection here only completes the requested scope. */
export async function getMatchesForScope(scope: {
  ids?: string[]; teamIds?: string[]; tournamentIds?: string[];
  from?: string; to?: string; status?: Match["status"]; pomPlayerId?: string;
}) {
  if ([scope.ids, scope.teamIds, scope.tournamentIds].some(ids => ids?.length === 0)) return [];
  const rows = await collectCountedKeysetPages<MatchRow>(async after => {
    let query = createSupabaseServerClient().from("matches").select(MATCH_COLUMNS, { count: "exact" })
      .order("id").limit(500);
    if (scope.ids) query = query.in("id", scope.ids);
    if (scope.teamIds) query = query.or(`team_a_id.in.(${scope.teamIds.join(",")}),team_b_id.in.(${scope.teamIds.join(",")})`);
    if (scope.tournamentIds) query = query.in("tournament_id", scope.tournamentIds);
    if (scope.from) query = query.gte("match_date", scope.from);
    if (scope.to) query = query.lt("match_date", scope.to);
    if (scope.status) query = query.eq("status", scope.status);
    if (scope.pomPlayerId) query = query.eq("official_pom_player_id", scope.pomPlayerId);
    if (after) query = query.gt("id", after);
    const { data, error, count } = await query;
    if (error) throw error;
    return { rows: (data ?? []) as MatchRow[], count };
  });
  return rows.map(mapMatch).sort((a, b) => a.matchDate.localeCompare(b.matchDate));
}

export async function getMatchNavIndex(tournamentIds: string[]) {
  if (!tournamentIds.length || !canQuerySupabase()) return [];
  const pages = await mapWithConcurrency(setIdChunks(tournamentIds), 4, ids =>
    collectCountedKeysetPages<{ id: string; tournament_id: string; match_date: string; status: Match["status"] }>(async after => {
      let query = createSupabaseServerClient().from("matches").select("id,tournament_id,match_date,status", { count: "exact" })
        .in("tournament_id", ids as string[]).order("id").limit(500);
      if (after) query = query.gt("id", after);
      const { data, error, count } = await query;
      if (error) throw error;
      return { rows: data ?? [], count };
    }));
  return pages.flat().map(row => ({ id: row.id, tournamentId: row.tournament_id, matchDate: row.match_date, status: row.status }));
}

export async function getFanHomeMatches(teamId: string) {
  if (!canQuerySupabase()) return [];
  const now = new Date().toISOString();
  const query = () => createSupabaseServerClient().from("matches").select(MATCH_COLUMNS)
    .or(`team_a_id.eq.${teamId},team_b_id.eq.${teamId}`);
  const results = await Promise.all([
    query().eq("status", "scheduled").gte("match_date", now).order("match_date").order("id").limit(3),
    query().or(`status.eq.completed,match_date.lt.${now}`).order("match_date", { ascending: false }).order("id", { ascending: false }).limit(2),
  ]);
  for (const result of results) if (result.error) throw result.error;
  return results.flatMap(result => ((result.data ?? []) as MatchRow[]).map(mapMatch));
}

export async function getTeamRecentResults(teamId: string, tournamentIds: string[]) {
  if (!teamId || !tournamentIds.length || !canQuerySupabase()) return "";
  const { data, error } = await createSupabaseServerClient().from("matches").select("winner_team_id")
    .or(`team_a_id.eq.${teamId},team_b_id.eq.${teamId}`).in("tournament_id", tournamentIds)
    .eq("status", "completed").order("match_date", { ascending: false }).order("id", { ascending: false }).limit(5);
  if (error) throw error;
  return (data ?? []).map(match => match.winner_team_id === teamId ? "W" : "L").join("-");
}

export async function getSetsForMatches(matchIds: string[]) {
  const chunks = setIdChunks(matchIds) as string[][];
  const groups = await mapWithConcurrency(chunks, 4, ids => collectCountedKeysetPages<SetRow>(async after => {
    let query = createSupabaseServerClient().from("sets").select("*", { count: "exact" })
      .in("match_id", ids).order("id").limit(500);
    if (after) query = query.gt("id", after);
    const { data, error, count } = await query;
    if (error) throw error;
    return { rows: (data ?? []) as SetRow[], count };
  }));
  return groups.flat().map(mapSet);
}

export async function getSetsByIds(setIds: string[]) {
  if (!setIds.length || !canQuerySupabase()) return [];
  const pages = await mapWithConcurrency(setIdChunks([...new Set(setIds)]), 4, async ids => {
    const { data, error } = await createSupabaseServerClient().from("sets").select("*").in("id", ids as string[]);
    if (error) throw error;
    return ((data ?? []) as SetRow[]).map(mapSet);
  });
  return pages.flat();
}

export async function getCompletedSetIdsForTournaments(tournamentIds: string[]) {
  if (!tournamentIds.length || !canQuerySupabase()) return [];
  const pages = await mapWithConcurrency(setIdChunks([...new Set(tournamentIds)]), 4, ids =>
    collectCountedKeysetPages<{ id: string; created_at: string }>(async after => {
      let query = createSupabaseServerClient().from("sets").select("id,created_at,matches!inner(tournament_id)", { count: "exact" })
        .in("matches.tournament_id", ids as string[]).not("winner_team_id", "is", null).order("id").limit(500);
      if (after) query = query.gt("id", after);
      const { data, error, count } = await query;
      if (error) throw error;
      return { rows: data ?? [], count };
    }));
  return pages.flat().sort((a,b) => b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id)).map(row => row.id);
}

export const getPlayerMetricStatLines = cache((playerId: string) => getPlayerStatLinesBase(undefined, playerId, false));

export async function getActivitySets(teamIds: string[], since: string, until: string) {
  if (!teamIds.length) return [];
  const rows = await collectCountedKeysetPages<SetRow>(async after => {
    let query = createSupabaseServerClient().from("sets")
      .select("*, matches!inner(team_a_id,team_b_id)", { count: "exact" })
      .or(`team_a_id.in.(${teamIds.join(",")}),team_b_id.in.(${teamIds.join(",")})`, { referencedTable: "matches" })
      .in("status", ["finished", "data_synced"])
      .gt("result_recorded_at", since).lte("result_recorded_at", until).order("id").limit(500);
    if (after) query = query.gt("id", after);
    const { data, error, count } = await query;
    if (error) throw error;
    return { rows: (data ?? []) as SetRow[], count };
  });
  return rows.map(mapSet);
}

// match_date [startIso, endIso) 범위의 매치만 조회한다. 일정(월 단위)·승부예측(시간 창)처럼
// 특정 구간만 렌더하는 화면이 전체 매치를 받아 메모리에서 거르지 않도록 공유한다.
async function getMatchesInRangeBase(startIso: string, endIso: string) {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from("matches")
      .select(MATCH_COLUMNS)
      .gte("match_date", startIso)
      .lt("match_date", endIso)
      .order("match_date", { ascending: true });

    if (error) {
      throw error;
    }

    return (data as MatchRow[]).map(mapMatch);
  }, []);
}

const getAdjacentPredictionMatchDateShared = unstable_cache(async (boundary: string, direction: "before" | "after") => {
  return fromSupabase(async () => {
    const query = createSupabaseServerClient().from("matches").select("match_date")
      .not("team_a_id", "is", null)
      .not("team_b_id", "is", null);
    const ascending = direction === "after";
    const { data, error } = await (ascending ? query.gte("match_date", boundary) : query.lt("match_date", boundary))
      .order("match_date", { ascending })
      .limit(1);
    if (error) throw error;
    return data[0]?.match_date ?? null;
  }, null);
}, ["lck-adjacent-prediction-match-date"], { revalidate: 30 });

export const getAdjacentPredictionMatchDate = cache(getAdjacentPredictionMatchDateShared);

// 팬 홈/서브페이지는 한 팀의 경기만 보여준다. 전체 매치를 받아 메모리에서 거르지 않고
// 해당 팀이 참가한 경기만 조회한다.
async function getMatchesByTeamIdBase(teamId: string) {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from("matches")
      .select(MATCH_COLUMNS)
      .or(`team_a_id.eq.${teamId},team_b_id.eq.${teamId}`)
      .order("match_date", { ascending: true });

    if (error) {
      throw error;
    }

    return (data as MatchRow[]).map(mapMatch);
  }, []);
}

// 일정 화면은 특정 월만 렌더한다. match_date는 timestamptz라 KST 월 경계를
// UTC instant로 환산해 [start, nextMonthStart) 로 조회한다.
async function getMatchesByMonthBase(year: number, month: number) {
  const pad = (value: number) => String(value).padStart(2, "0");
  const startIso = new Date(`${year}-${pad(month)}-01T00:00:00+09:00`).toISOString();
  const endYear = month === 12 ? year + 1 : year;
  const endMonth = month === 12 ? 1 : month + 1;
  const endIso = new Date(`${endYear}-${pad(endMonth)}-01T00:00:00+09:00`).toISOString();
  return getMatchesInRangeBase(startIso, endIso);
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// matchId 는 내부 UUID 또는 leaguepedia/lolesports 원본 매치 ID 중 하나일 수 있다.
// 전체 매치를 가져와 find()하는 대신, 셋 중 해당하는 컬럼만 직접 조회한다.
async function getMatchByIdBase(matchId: string) {
  const decodedMatchId = decodeURIComponent(matchId);
  const isUuid = UUID_PATTERN.test(decodedMatchId);

  return fromSupabase(async () => {
    const supabase = createSupabaseServerClient();

    // 대부분의 링크는 내부 UUID를 쓴다. UUID면 그 조회를 먼저 시도하고, 맞으면
    // 원본 ID 조회 2건은 건너뛴다.
    if (isUuid) {
      const idResult = await supabase
        .from("matches")
        .select(MATCH_COLUMNS)
        .eq("id", decodedMatchId)
        .maybeSingle();
      if (idResult.error) throw idResult.error;
      if (idResult.data) return mapMatch(idResult.data as MatchRow);
    }

    const [leaguepediaResult, lolesportsResult] = await Promise.all([
      supabase.from("matches").select(MATCH_COLUMNS).eq("leaguepedia_match_id", decodedMatchId).maybeSingle(),
      supabase.from("matches").select(MATCH_COLUMNS).eq("lolesports_match_id", decodedMatchId).maybeSingle(),
    ]);
    if (leaguepediaResult.error) throw leaguepediaResult.error;
    if (lolesportsResult.error) throw lolesportsResult.error;

    const row = leaguepediaResult.data ?? lolesportsResult.data;
    return row ? mapMatch(row as MatchRow) : undefined;
  }, undefined);
}

async function getSetsByMatchIdBase(matchId: string) {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from("sets")
      .select("*")
      .eq("match_id", matchId)
      .order("set_number", { ascending: true });

    if (error) {
      throw error;
    }

    return (data as SetRow[]).map(mapSet);
  }, []);
}

export type SetDataCompletion = {
  pickCount: number;
  banCount: number;
  playerStatCount: number;
  timelineEventCount: number;
};

/** 세트 목록 화면에 표시할 세트별 픽/밴/선수스탯/타임라인 개수. 매치 하나가 가진 세트 수(3~5개) 기준이라 청크 없이 조회한다. */
async function getSetDataCompletionBySetIdBase(
  setIds: string[],
): Promise<Map<string, SetDataCompletion>> {
  const result = new Map<string, SetDataCompletion>();
  if (setIds.length === 0) {
    return result;
  }

  return fromSupabase(async () => {
    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase.from("sets")
      .select("id, set_picks_bans(action_type), set_player_stats(count), timeline_events(count)")
      .in("id", setIds);
    if (error) throw error;
    for (const row of data ?? []) {
      const actions = row.set_picks_bans as { action_type: string }[];
      result.set(row.id, {
        pickCount: actions.filter((action) => action.action_type === "pick").length,
        banCount: actions.filter((action) => action.action_type !== "pick").length,
        playerStatCount: row.set_player_stats[0]?.count ?? 0,
        timelineEventCount: row.timeline_events[0]?.count ?? 0,
      });
    }

    return result;
  }, result);
}

async function getSetsBase() {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from("sets")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    return (data as SetRow[]).map(mapSet);
  }, []);
}

async function getSetByIdBase(setId: string) {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from("sets")
      .select("*")
      .eq("id", setId)
      .maybeSingle();

    if (error) {
      throw error;
    }

    return data ? mapSet(data as SetRow) : undefined;
  }, undefined);
}

/** 특정 경기의 다시보기가 있는 세트만 조회한다. */
async function getMatchVodsByMatchIdBase(matchId: string) {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from("sets")
      .select("set_number, vod_url, vod_provider, vod_thumbnail_url")
      .eq("match_id", matchId)
      .not("vod_url", "is", null)
      .order("set_number", { ascending: true });

    if (error) {
      throw error;
    }

    const rows = (data ?? []) as Array<{
      set_number: number;
      vod_url: string;
      vod_provider: string | null;
      vod_thumbnail_url: string | null;
    }>;

    return rows.map((row) => ({
      setNumber: row.set_number,
      url: row.vod_url,
      provider: row.vod_provider,
      thumbnailUrl: row.vod_thumbnail_url,
      embedUrl: vodEmbedUrlFor(row.vod_provider ?? "", row.vod_url),
    }));
  }, [] as MatchVod[]);
}

async function getChampionsBase() {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from("champions")
      .select("*")
      .order("name", { ascending: true });

    if (error) {
      throw error;
    }

    return (data as ChampionRow[])
      .map(mapChampion)
      .sort((a, b) => a.name.localeCompare(b.name, "ko"));
  }, []);
}

/** setId 배열을 URL 길이 제한에 걸리지 않도록 청크 단위로 나눈다. 배열이 아니면 단일 조회용으로 [null]을 반환. */
function setIdChunks(setId?: string | string[], size = 100): (string | string[] | null)[] {
  if (!Array.isArray(setId)) return [setId ?? null];
  const chunks: string[][] = [];
  for (let i = 0; i < setId.length; i += size) {
    chunks.push(setId.slice(i, i + size));
  }
  return chunks;
}

async function getSetPicksBansBase(setId?: string | string[]) {
  if (Array.isArray(setId) && setId.length === 0) {
    return [];
  }

  return fromSupabase(async () => {
    const supabase = createSupabaseServerClient();
    const pageSize = 1000;

    const rows = (await mapWithConcurrency(setIdChunks(setId), 4, async (ids) => {
      const chunkRows: SetPickBanRow[] = [];
      for (let from = 0; ;) {
        let query = supabase
          .from("set_picks_bans")
          .select("id, set_id, phase, action_type, order_index, team_id, champion_id, side", { count: "exact" })
          .order("order_index", { ascending: true })
          .order("set_id", { ascending: true })
          .range(from, from + pageSize - 1);

        if (Array.isArray(ids)) {
          query = query.in("set_id", ids);
        } else if (ids) {
          query = query.eq("set_id", ids);
        }

        const { data, error, count } = await query;

        if (error) {
          throw error;
        }

        chunkRows.push(...((data ?? []) as SetPickBanRow[]));

        if (!data?.length || (count !== null && chunkRows.length >= count)) {
          break;
        }
        // Advance by returned rows, since a project can cap below pageSize.
        from += data.length;
      }
      return chunkRows;
    })).flat();

    return rows.map((row) => ({
      id: row.id,
      setId: row.set_id,
      phase: row.phase,
      actionType: row.action_type,
      orderIndex: row.order_index,
      teamId: row.team_id ?? "",
      championId: row.champion_id ?? "",
      side: row.side ?? "blue",
    }));
  }, []);
}

async function getPlayerStatLinesBase(setId?: string | string[], playerId?: string, includeLoadout = true) {
  if (Array.isArray(setId) && setId.length === 0) return [];
  return fromSupabase(async () => {
    const supabase = createSupabaseServerClient();
    const pageSize = 1000;
    const metricColumns = "set_id, player_id, team_id, position, champion_id, kills, deaths, assists, cs, gold, damage_to_champions, vision_score, dpm, damage_share, vision_score_per_minute, cs_per_minute, gold_diff_at_10, xp_diff_at_10, cs_diff_at_10, gold_diff_at_15, xp_diff_at_15, cs_diff_at_15, sets(duration_seconds, patch)";
    const columns = includeLoadout
      ? `${metricColumns}, champion_level, item0, item1, item2, item3, item4, item5, item6, spell0, spell1, rune0, rune1, role_bound_item, full_rune_names`
      : metricColumns;

    const rows = (await mapWithConcurrency(setIdChunks(setId), 4, async (ids) => {
      const chunkRows: SetPlayerStatsRow[] = [];
      for (let from = 0; ;) {
        let query = supabase
          .from("set_player_stats")
          .select(columns, { count: "exact" })
          .order("position", { ascending: true })
          .order("set_id", { ascending: true })
          .range(from, from + pageSize - 1);

        if (Array.isArray(ids)) {
          query = query.in("set_id", ids);
        } else if (ids) {
          query = query.eq("set_id", ids);
        }

        if (playerId) {
          query = query.eq("player_id", playerId);
        }

        const { data, error, count } = await query;

        if (error) {
          throw error;
        }

        chunkRows.push(...((data ?? []) as unknown as SetPlayerStatsRow[]));

        if (!data?.length || (count !== null && chunkRows.length >= count)) {
          break;
        }
        from += data.length;
      }
      return chunkRows;
    })).flat();

    const teamDamageBySetTeam = new Map<string, number>();
    for (const row of rows) {
      const key = `${row.set_id}:${row.team_id}`;
      teamDamageBySetTeam.set(
        key,
        (teamDamageBySetTeam.get(key) ?? 0) + (row.damage_to_champions ?? 0),
      );
    }

    return rows.map((row) => ({
      setId: row.set_id,
      playerId: row.player_id,
      teamId: row.team_id,
      position: row.position,
      championId: row.champion_id,
      championLevel: row.champion_level ?? null,
      kills: row.kills,
      deaths: row.deaths,
      assists: row.assists,
      cs: row.cs,
      gold: row.gold,
      damageToChampions: row.damage_to_champions,
      teamKills: 0,
      teamDamage: teamDamageBySetTeam.get(`${row.set_id}:${row.team_id}`) ?? 0,
      gameMinutes:
        (Array.isArray(row.sets)
          ? row.sets[0]?.duration_seconds ?? 0
          : row.sets?.duration_seconds ?? 0) / 60,
      visionScore: row.vision_score,
      dpm: row.dpm ?? null,
      damageShare: row.damage_share ?? null,
      visionScorePerMinute: row.vision_score_per_minute ?? null,
      csPerMinute: row.cs_per_minute ?? null,
      goldDiffAt10: row.gold_diff_at_10 ?? null,
      xpDiffAt10: row.xp_diff_at_10 ?? null,
      csDiffAt10: row.cs_diff_at_10 ?? null,
      goldDiffAt15: row.gold_diff_at_15 ?? null,
      xpDiffAt15: row.xp_diff_at_15 ?? null,
      csDiffAt15: row.cs_diff_at_15 ?? null,
      itemIds: [row.item0, row.item1, row.item2, row.item3, row.item4, row.item5, row.item6].map(
        (itemId) => itemId ?? null,
      ),
      spellIds: [row.spell0, row.spell1].map((spellId) => spellId ?? null),
      runeIds: [row.rune0, row.rune1].map((runeId) => runeId ?? null),
      roleBoundItem: row.role_bound_item ?? null,
      fullRuneNames: row.full_rune_names ?? null,
      patch: Array.isArray(row.sets) ? (row.sets[0]?.patch ?? null) : (row.sets?.patch ?? null),
    }));
  }, []);
}

/** Same statistics/order as detailed lines, without item/spell/rune payloads. */
const getPlayerBenchmarkStatLinesChunk = unstable_cache(
  (setIds: string[]) => getPlayerStatLinesBase(setIds, undefined, false),
  ["lck-player-benchmark-stat-lines-chunk-v1"],
  { revalidate: 30 },
);

export async function getPlayerBenchmarkStatLines(setIds: string[]) {
  if (setIds.length === 0) return [];
  // 공개 경기/세트 목록과 같은 주기로 재사용하며 개인별 데이터는 포함하지 않는다.
  // 표본 전체가 2MB 캐시 제한을 넘지 않도록 기존 조회 단위인 100세트씩 저장한다.
  const chunks: string[][] = [];
  for (let index = 0; index < setIds.length; index += 100) chunks.push(setIds.slice(index, index + 100));
  return (await mapWithConcurrency(chunks, 4, getPlayerBenchmarkStatLinesChunk)).flat();
}

export async function getLeagueAverageStatsBase() {
  return fromSupabase(async () => {
    const supabase = createSupabaseServerClient();
    const [{ data: pRows }, { data: sRows }] = await Promise.all([
      supabase
        .from("set_player_stats")
        .select("set_id, team_id, kills, deaths, assists, damage_to_champions, gold_diff_at_15"),
      supabase
        .from("sets")
        .select("blue_dragons, red_dragons, blue_barons, red_barons"),
    ]);

    // 세트×팀 단위로 집계
    const bySetTeam = new Map<string, { kills: number; deaths: number; assists: number; dmg: number; goldDiff: number; n: number }>();
    for (const r of pRows ?? []) {
      const key = `${r.set_id}:${r.team_id}`;
      const cur = bySetTeam.get(key) ?? { kills: 0, deaths: 0, assists: 0, dmg: 0, goldDiff: 0, n: 0 };
      cur.kills += r.kills ?? 0;
      cur.deaths += r.deaths ?? 0;
      cur.assists += r.assists ?? 0;
      cur.dmg += r.damage_to_champions ?? 0;
      cur.goldDiff += r.gold_diff_at_15 ?? 0;
      cur.n += 1;
      bySetTeam.set(key, cur);
    }

    const entries = [...bySetTeam.values()];
    const n = Math.max(entries.length, 1);
    const avgKda = entries.reduce((s, e) => s + (e.deaths > 0 ? (e.kills + e.assists) / e.deaths : e.kills + e.assists), 0) / n;
    const avgDmg = entries.reduce((s, e) => s + e.dmg, 0) / n;
    const avgGoldDiff = entries.reduce((s, e) => s + e.goldDiff / Math.max(e.n, 1), 0) / n;

    const setN = Math.max((sRows ?? []).length, 1);
    const avgObjectives = (sRows ?? []).reduce(
      (s, r) => s + ((r.blue_dragons ?? 0) + (r.red_dragons ?? 0) + (r.blue_barons ?? 0) + (r.red_barons ?? 0)) / 2,
      0,
    ) / setN;

    return { avgKda, avgDmg, avgGoldDiff, avgObjectives };
  }, { avgKda: 3.5, avgDmg: 91520, avgGoldDiff: 0, avgObjectives: 2.64 });
}

async function getPlayerStatLinesByTeamBase(teamId: string) {
  return fromSupabase(async () => {
    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase
      .from("set_player_stats")
      .select("set_id, kills, deaths, assists, damage_to_champions, gold_diff_at_15")
      .eq("team_id", teamId);
    if (error) throw error;
    return (data ?? []) as {
      set_id: string;
      kills: number;
      deaths: number;
      assists: number;
      damage_to_champions: number;
      gold_diff_at_15: number | null;
    }[];
  }, []);
}

async function getTeamNewsBase(teamId: string) {
  return fromSupabase(async () => {
    const supabase = createSupabaseServerClient();
    const [videosResult, socialPostsResult] = await Promise.all([
      supabase
        .from("team_videos")
        .select("*")
        .eq("team_id", teamId)
        .order("published_at", { ascending: false }),
      supabase
        .from("team_social_posts")
        .select("*")
        .eq("team_id", teamId)
        .order("published_at", { ascending: false }),
    ]);

    if (videosResult.error) {
      throw videosResult.error;
    }
    if (socialPostsResult.error) {
      throw socialPostsResult.error;
    }

    return {
      videos: (videosResult.data as TeamVideoRow[]).map(mapTeamVideo),
      socialPosts: (socialPostsResult.data as TeamSocialPostRow[]).map((row) => ({
        id: row.id,
        teamId: row.team_id,
        platform: row.platform,
        title: row.title,
        content: row.content ?? "",
        sourceUrl: row.source_url,
        thumbnailUrl: row.thumbnail_url ?? undefined,
        publishedAt: row.published_at ?? "",
      })),
    };
  }, { videos: [], socialPosts: [] });
}

export type FanFeedOffsets = { team: number; player: number };

/** Read an older deep link directly instead of downloading its entire channel. */
export async function getFanVideoByRouteId(teamId: string, playerIds: string[], routeId: string) {
  const supabase = createSupabaseServerClient();
  const teamIdMatch = /^team-([0-9a-f-]{36})$/i.exec(routeId);
  const playerIdMatch = /^player-([0-9a-f-]{36})$/i.exec(routeId);
  const [teamResult, playerResult] = await Promise.all([
    playerIdMatch ? Promise.resolve({ data: [], error: null }) : supabase.from("team_videos").select("*").eq("team_id", teamId).eq(teamIdMatch ? "id" : "youtube_video_id", teamIdMatch?.[1] ?? routeId).limit(1),
    teamIdMatch || !playerIds.length ? Promise.resolve({ data: [], error: null }) : supabase.from("player_videos").select("*").eq("team_id", teamId).in("player_id", playerIds).eq(playerIdMatch ? "id" : "youtube_video_id", playerIdMatch?.[1] ?? routeId).limit(1),
  ]);
  if (teamResult.error) throw teamResult.error;
  if (playerResult.error && playerResult.error.code !== "PGRST205") throw playerResult.error;
  if (!teamResult.data?.length && !playerResult.data?.length && /^[\w-]{11}$/.test(routeId)) {
    // Older imports can have a URL but no youtube_video_id. Preserve links
    // produced by normalizeYoutubeVideo without reading the full feed.
    const filter = `video_url.ilike.*${routeId}*,embed_url.ilike.*${routeId}*`;
    const [legacyTeam, legacyPlayer] = await Promise.all([
      supabase.from("team_videos").select("*").eq("team_id", teamId).or(filter).limit(1),
      !playerIds.length ? Promise.resolve({ data: [], error: null }) : supabase.from("player_videos").select("*").eq("team_id", teamId).in("player_id", playerIds).or(filter).limit(1),
    ]);
    if (legacyTeam.error) throw legacyTeam.error;
    if (legacyPlayer.error && legacyPlayer.error.code !== "PGRST205") throw legacyPlayer.error;
    return { teamVideos: (legacyTeam.data as TeamVideoRow[]).map(mapTeamVideo), playerVideos: ((legacyPlayer.data ?? []) as PlayerVideoRow[]).map(mapPlayerVideo) };
  }
  return { teamVideos: (teamResult.data as TeamVideoRow[]).map(mapTeamVideo), playerVideos: ((playerResult.data ?? []) as PlayerVideoRow[]).map(mapPlayerVideo) };
}

async function getFanVideoFeedBase(teamId: string, playerIds: string[], limit?: number, offsets?: FanFeedOffsets, ownerId?: string) {
  return fromSupabase(async () => {
    const supabase = createSupabaseServerClient();
    const teamVideosQuery = supabase
      .from("team_videos")
      .select("*")
      .eq("team_id", teamId)
      .order("published_at", { ascending: false, nullsFirst: false });
    let playerVideosQuery = supabase
      .from("player_videos")
      .select("*")
      .eq("team_id", teamId)
      .in("player_id", playerIds)
      .order("published_at", { ascending: false, nullsFirst: false });
    if (ownerId && ownerId !== "team") playerVideosQuery = playerVideosQuery.eq("player_id", ownerId);
    const [teamVideosResult, playerVideosResult] = await Promise.all([
      ownerId && ownerId !== "team" ? Promise.resolve({ data: [], error: null }) : offsets && limit ? teamVideosQuery.order("id").range(offsets.team, offsets.team + limit - 1) : limit ? teamVideosQuery.limit(limit) : teamVideosQuery,
      playerIds.length === 0 || ownerId === "team"
        ? Promise.resolve({ data: [], error: null })
        : offsets && limit ? playerVideosQuery.order("id").range(offsets.player, offsets.player + limit - 1) : limit ? playerVideosQuery.limit(limit) : playerVideosQuery,
    ]);

    if (teamVideosResult.error) {
      throw teamVideosResult.error;
    }
    if (
      playerVideosResult.error &&
      !(
        typeof playerVideosResult.error === "object" &&
        "code" in playerVideosResult.error &&
        playerVideosResult.error.code === "PGRST205"
      )
    ) {
      throw playerVideosResult.error;
    }

    return {
      teamVideos: (teamVideosResult.data as TeamVideoRow[]).map(mapTeamVideo),
      playerVideos: ((playerVideosResult.data ?? []) as PlayerVideoRow[]).map(mapPlayerVideo),
    };
  }, { teamVideos: [], playerVideos: [] });
}

async function getCommunityPostsBase() {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from("community_posts")
      .select("*")
      .is("deleted_at", null)
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    return (data as CommunityPostRow[]).map(mapCommunityPost);
  }, []);
}

async function getLatestTeamVideosBase(limit = 8) {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from("team_videos")
      .select("*")
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(limit);

    if (error) throw error;
    return (data as TeamVideoRow[]).map(mapTeamVideo);
  }, []);
}

function isMissingTableError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error.code === "PGRST205" || error.code === "42P01")
  );
}

async function getHomeHeroSlidesBase({ activeOnly = true, limit }: { activeOnly?: boolean; limit?: number } = {}) {
  return fromSupabase(async () => {
    const supabase = createSupabaseServerClient();
    let query = supabase
      .from("home_hero_slides")
      .select("*")
      .order("order_index", { ascending: true })
      .order("created_at", { ascending: false });

    if (activeOnly) {
      query = query.eq("is_active", true);
    }

    if (limit) {
      query = query.limit(limit);
    }

    const { data, error } = await query;

    if (error) {
      if (isMissingTableError(error)) return [];
      throw error;
    }

    return (data as HomeHeroSlideRow[]).map(mapHomeHeroSlide);
  }, []);
}

async function getTeamEngagementStatusBase(teamId: string, hashedVoterKey: string) {
  return fromSupabase(async () => {
    // team_fans/team_checkins는 RLS로 anon 조회가 막혀 있어 admin 클라이언트로 읽는다(쓰기 액션과 동일).
    const supabase = createSupabaseAdminClient();
    const todayKST = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Seoul" });

    const [{ data: fan }, { data: checkin }] = await Promise.all([
      supabase
        .from("team_fans")
        .select("id")
        .eq("team_id", teamId)
        .eq("voter_key", hashedVoterKey)
        .maybeSingle(),
      supabase
        .from("team_checkins")
        .select("id")
        .eq("voter_key", hashedVoterKey)
        .eq("checkin_date", todayKST)
        .maybeSingle(),
    ]);

    return { isFan: !!fan, isCheckedInToday: !!checkin };
  }, { isFan: false, isCheckedInToday: false });
}

async function getTeamFanCountBase(teamId: string) {
  const { data, error } = await createSupabaseAdminClient().rpc("read_fan_totals", {
    p_team_id: teamId, p_since: new Date().toISOString(),
  });
  if (error) throw error;
  return Number(data.fanCount);
}

async function getAllTeamVideosBase() {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from("team_videos")
      .select("*")
      .order("published_at", { ascending: false, nullsFirst: false });

    if (error) throw error;
    return (data as TeamVideoRow[]).map(mapTeamVideo);
  }, []);
}

async function getHubCommunityPostsBase(limit = 5) {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from("community_posts")
      .select("*")
      .eq("site_scope", "hub")
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) throw error;
    return (data as CommunityPostRow[]).map(mapCommunityPost);
  }, []);
}

async function getFanRatingsBase() {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from("fan_ratings")
      .select("id, set_id, match_id, player_id, team_id, rating, review, created_at, author_id, blinded_at")
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    return mapFanRatingsWithAuthors(data as FanRatingRow[]);
  }, []);
}

export type PlayerRatingMetric = Pick<FanRating,
  "id" | "setId" | "matchId" | "playerId" | "teamId" | "rating" | "createdAt"
>;

export async function getPlayerStatSetIds(playerId: string): Promise<string[]> {
  if (!canQuerySupabase()) return [];
  const supabase = createSupabaseServerClient();
  const rows = await collectCountedKeysetPages<{ id: string }>(async (afterId) => {
    let query = supabase.from("set_player_stats").select("id:set_id", { count: "exact" })
      .eq("player_id", playerId).order("set_id", { ascending: true }).limit(1000);
    if (afterId) query = query.gt("set_id", afterId);
    const { data, error, count } = await query;
    if (error) throw error;
    return { rows: data ?? [], count };
  });
  return rows.map((row) => row.id);
}

/** 본인 평균 계산용 점수만 조회한다. POG는 DB 집계 결과를 따로 받는다. */
export async function getPlayerSetRatingMetrics(
  playerId: string,
  setIds: string[],
): Promise<PlayerRatingMetric[]> {
  if (setIds.length === 0 || !canQuerySupabase()) return [];
  const supabase = createSupabaseServerClient();
  type Row = Pick<FanRatingRow, "id" | "set_id" | "match_id" | "player_id" | "team_id" | "rating" | "created_at">;
  const rows = (await mapWithConcurrency(setIdChunks([...new Set(setIds)]), 4, async (ids) =>
    collectCountedKeysetPages<Row>(async (afterId) => {
      let query = supabase.from("fan_ratings")
        .select("id, set_id, match_id, player_id, team_id, rating, created_at", { count: "exact" })
        .in("set_id", ids as string[])
        .eq("player_id", playerId)
        .order("id", { ascending: true }).limit(1000);
      if (afterId) query = query.gt("id", afterId);
      const { data, error, count } = await query;
      if (error) throw error;
      return { rows: (data ?? []) as Row[], count };
    }),
  )).flat();
  return rows.map((row) => ({
    id: row.id, setId: row.set_id, matchId: row.match_id,
    playerId: row.player_id, teamId: row.team_id,
    rating: Number(row.rating), createdAt: row.created_at,
  })).sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
}

export async function getPlayerFanPogSetIdsBase(playerId: string, setIds: string[]): Promise<string[]> {
  if (setIds.length === 0 || !canQuerySupabase()) return [];
  const supabase = createSupabaseServerClient();
  const pages = await mapWithConcurrency(setIdChunks([...new Set(setIds)]), 4, async (ids) => {
    const { data, error } = await supabase.rpc("get_player_fan_pog_set_ids", {
      p_player_id: playerId, p_set_ids: ids,
    });
    if (error) throw error;
    return ((data ?? []) as { set_id: string }[]).map((row) => row.set_id);
  });
  return pages.flat();
}

export type PlayerReviewCursor = { createdAt: string; id: string };
export type PlayerReviewPage = { ratings: FanRating[]; nextCursor: PlayerReviewCursor | null };
const PLAYER_REVIEW_PAGE_SIZE = 5;

export type SetRatingSummary = {
  playerId: string; teamId: string; count: number; total: number; latestAt: string; reviewCount: number;
};

export async function getSetRatingSummary(setId: string): Promise<SetRatingSummary[]> {
  if (!canQuerySupabase()) return [];
  const { data, error } = await createSupabaseAdminClient().rpc("read_set_rating_summary", { p_set_id: setId });
  if (error) throw error;
  return (data ?? []).map((row: { player_id: string; team_id: string; rating_count: number; rating_total: number; latest_at: string; review_count: number }) => ({
    playerId: row.player_id, teamId: row.team_id, count: Number(row.rating_count),
    total: Number(row.rating_total), latestAt: row.latest_at, reviewCount: Number(row.review_count),
  }));
}

export async function getOwnSetRatings(setId: string, userId?: string): Promise<FanRating[]> {
  if (!userId || !canQuerySupabase()) return [];
  const { data, error } = await createSupabaseServerClient().from("fan_ratings")
    .select("id, set_id, match_id, player_id, team_id, rating, review, created_at, author_id, blinded_at")
    .eq("set_id", setId).eq("author_id", userId);
  if (error) throw error;
  return ((data ?? []) as FanRatingRow[]).map(row => mapFanRating(row));
}

export async function getPlayersByIds(ids: string[]): Promise<Player[]> {
  if (!ids.length || !canQuerySupabase()) return [];
  const pages = await mapWithConcurrency(setIdChunks([...new Set(ids)]), 4, async (chunk) => {
    const { data, error } = await createSupabaseServerClient().from("players").select("*").in("id", chunk as string[]);
    if (error) throw error;
    return ((data ?? []) as PlayerRow[]).map(mapPlayer);
  });
  return pages.flat();
}

export async function getMatchReviewPage(
  matchId: string, setId: string, playerId: string | null = null, cursor: PlayerReviewCursor | null = null, pageSize = 5,
): Promise<PlayerReviewPage> {
  if (!canQuerySupabase()) return { ratings: [], nextCursor: null };
  const rows: FanRatingRow[] = [];
  let after = cursor;
  while (rows.length <= pageSize) {
    let query = createSupabaseServerClient().from("fan_ratings")
      .select("id, set_id, match_id, player_id, team_id, rating, review, created_at, author_id, blinded_at")
      .eq("match_id", matchId).eq("set_id", setId).is("blinded_at", null)
      .not("review", "is", null).neq("review", "")
      .order("created_at", { ascending: false }).order("id", { ascending: false })
      .limit(pageSize + 1);
    if (playerId) query = query.eq("player_id", playerId);
    if (after) query = query.or(`created_at.lt.${after.createdAt},and(created_at.eq.${after.createdAt},id.lt.${after.id})`);
    const { data, error } = await query;
    if (error) throw error;
    const batch = (data ?? []) as FanRatingRow[];
    if (!batch.length) break;
    rows.push(...batch.filter(row => mapFanRating(row).review.trim()));
    const last = batch.at(-1)!;
    after = { createdAt: last.created_at, id: last.id };
  }
  const selected = rows.slice(0, pageSize);
  const last = selected.at(-1);
  return {
    ratings: await mapFanRatingsWithAuthors(selected),
    nextCursor: rows.length > pageSize && last ? { createdAt: last.created_at, id: last.id } : null,
  };
}

/** 각 세트 청크에서 다음 6개만 읽어 병합한다. 숨김/금칙어 리뷰는 페이지를 채울 때 건너뛴다. */
export async function getPlayerReviewPage(
  playerId: string,
  setIds: string[],
  cursor: PlayerReviewCursor | null = null,
): Promise<PlayerReviewPage> {
  if (setIds.length === 0 || !canQuerySupabase()) return { ratings: [], nextCursor: null };
  const supabase = createSupabaseServerClient();
  const pages = await mapWithConcurrency(setIdChunks([...new Set(setIds)]), 4, async (ids) => {
    const visible: FanRatingRow[] = [];
    let after = cursor;
    while (visible.length <= PLAYER_REVIEW_PAGE_SIZE) {
      let query = supabase.from("fan_ratings")
        .select("id, set_id, match_id, player_id, team_id, rating, review, created_at, author_id, blinded_at")
        .eq("player_id", playerId).in("set_id", ids as string[])
        .is("blinded_at", null).not("review", "is", null).neq("review", "")
        .order("created_at", { ascending: false }).order("id", { ascending: false })
        .limit(PLAYER_REVIEW_PAGE_SIZE + 1);
      if (after) query = query.or(`created_at.lt.${after.createdAt},and(created_at.eq.${after.createdAt},id.lt.${after.id})`);
      const { data, error } = await query;
      if (error) throw error;
      const rows = (data ?? []) as FanRatingRow[];
      if (rows.length === 0) break;
      visible.push(...rows.filter((row) => mapFanRating(row).review.trim()));
      const last = rows.at(-1)!;
      after = { createdAt: last.created_at, id: last.id };
    }
    return visible.slice(0, PLAYER_REVIEW_PAGE_SIZE + 1);
  });
  const rows = pages.flat().sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id));
  const selected = rows.slice(0, PLAYER_REVIEW_PAGE_SIZE);
  // 이 목록에는 반응 버튼이 없으므로 표시할 작성자만 조회한다.
  const authorIds = [...new Set(selected.flatMap((row) => row.author_id ? [row.author_id] : []))];
  const profiles = await getPublicRankProfiles(authorIds);
  const ratings = selected.map((row) => {
    const profile = row.author_id ? profiles.get(row.author_id) : undefined;
    return mapFanRating(row, profile?.nickname, profile?.profileImageUrl, profile?.tier);
  });
  const last = selected.at(-1);
  return {
    ratings,
    nextCursor: rows.length > PLAYER_REVIEW_PAGE_SIZE && last ? { createdAt: last.created_at, id: last.id } : null,
  };
}

async function getFanRatingsByMatchIdBase(matchId: string) {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from("fan_ratings")
      .select("id, set_id, match_id, player_id, team_id, rating, review, created_at, author_id, blinded_at")
      .eq("match_id", matchId)
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    return mapFanRatingsWithAuthors(data as FanRatingRow[]);
  }, []);
}

async function getFanRatingsByTeamIdBase(teamId: string) {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from("fan_ratings")
      .select("id, set_id, match_id, player_id, team_id, rating, review, created_at, author_id, blinded_at")
      .eq("team_id", teamId)
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    return mapFanRatingsWithAuthors(data as FanRatingRow[]);
  }, []);
}

export type TimelineEvent = {
  id: string;
  setId: string;
  timestampMs: number;
  minute: number;
  eventType: "CHAMPION_KILL" | "ELITE_MONSTER_KILL" | "BUILDING_KILL";
  teamId: string | null;
  playerId: string | null;
  killerPlayerId: string | null;
  victimPlayerId: string | null;
  assistPlayerIds: string[];
  monsterType: string | null;
  buildingType: string | null;
  laneType: string | null;
};

async function getTimelineEventsBase(setId: string): Promise<TimelineEvent[]> {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from("timeline_events")
      .select("id, set_id, timestamp_ms, minute, event_type, team_id, player_id, killer_player_id, victim_player_id, assist_player_ids, monster_type, building_type, lane_type")
      .eq("set_id", setId)
      .in("event_type", ["CHAMPION_KILL", "ELITE_MONSTER_KILL", "BUILDING_KILL"])
      .order("timestamp_ms", { ascending: true });

    if (error) throw error;

    return (data ?? []).map((row) => ({
      id: row.id as string,
      setId: row.set_id as string,
      timestampMs: row.timestamp_ms as number,
      minute: row.minute as number,
      eventType: row.event_type as TimelineEvent["eventType"],
      teamId: row.team_id as string | null,
      playerId: row.player_id as string | null,
      killerPlayerId: row.killer_player_id as string | null,
      victimPlayerId: row.victim_player_id as string | null,
      assistPlayerIds: (row.assist_player_ids as string[]) ?? [],
      monsterType: row.monster_type as string | null,
      buildingType: row.building_type as string | null,
      laneType: row.lane_type as string | null,
    }));
  }, []);
}

export type PlayerBuildEvent = {
  playerId: string;
  timestampMs: number;
  minute: number;
  eventType: "ITEM_PURCHASED" | "ITEM_SOLD" | "ITEM_UNDO" | "SKILL_LEVEL_UP";
  itemId: number | null;
  beforeItemId: number | null;
  afterItemId: number | null;
  skillSlot: number | null;
  levelUpType: string | null;
};

/** 세트의 아이템 구매/판매/스킬 레벨업 이벤트를 시간순으로 반환한다(라이엇 타임라인 원본 미러링). */
async function getPlayerBuildEventsBase(setId: string): Promise<PlayerBuildEvent[]> {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from("timeline_events")
      .select("player_id, timestamp_ms, minute, event_type, raw_event_json")
      .eq("set_id", setId)
      .in("event_type", ["ITEM_PURCHASED", "ITEM_SOLD", "ITEM_UNDO", "SKILL_LEVEL_UP"])
      .not("player_id", "is", null)
      .order("timestamp_ms", { ascending: true });

    if (error) throw error;

    return (data ?? []).map((row) => {
      const raw = (row.raw_event_json ?? {}) as { itemId?: number; beforeId?: number; afterId?: number; skillSlot?: number; levelUpType?: string };
      return {
        playerId: row.player_id as string,
        timestampMs: row.timestamp_ms as number,
        minute: row.minute as number,
        eventType: row.event_type as PlayerBuildEvent["eventType"],
        itemId: typeof raw.itemId === "number" ? raw.itemId : null,
        beforeItemId: typeof raw.beforeId === "number" ? raw.beforeId : null,
        afterItemId: typeof raw.afterId === "number" ? raw.afterId : null,
        skillSlot: typeof raw.skillSlot === "number" ? raw.skillSlot : null,
        levelUpType: raw.levelUpType ?? null,
      };
    });
  }, []);
}

/** 세트의 분당(프레임) 골드/경험치/CS 스냅샷. 라이엇 타임라인 프레임 동기화가 없으면 빈 배열. */
export type MatchTimelineFrame = {
  id: string;
  setId: string;
  minute: number;
  timestampMs: number;
  blueTotalGold: number | null;
  redTotalGold: number | null;
  goldDiff: number | null;
  blueTotalXp: number | null;
  redTotalXp: number | null;
  xpDiff: number | null;
  blueTotalCs: number | null;
  redTotalCs: number | null;
  csDiff: number | null;
};

async function getTimelineFramesBase(setId: string): Promise<MatchTimelineFrame[]> {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from("match_timeline_frames")
      .select("id, set_id, minute, timestamp_ms, blue_total_gold, red_total_gold, gold_diff, blue_total_xp, red_total_xp, xp_diff, blue_total_cs, red_total_cs, cs_diff")
      .eq("set_id", setId)
      .order("minute", { ascending: true });

    if (error) throw error;

    return (data ?? []).map((row) => ({
      id: row.id as string,
      setId: row.set_id as string,
      minute: row.minute as number,
      timestampMs: row.timestamp_ms as number,
      blueTotalGold: row.blue_total_gold as number | null,
      redTotalGold: row.red_total_gold as number | null,
      goldDiff: row.gold_diff as number | null,
      blueTotalXp: row.blue_total_xp as number | null,
      redTotalXp: row.red_total_xp as number | null,
      xpDiff: row.xp_diff as number | null,
      blueTotalCs: row.blue_total_cs as number | null,
      redTotalCs: row.red_total_cs as number | null,
      csDiff: row.cs_diff as number | null,
    }));
  }, []);
}

async function getFanPogVotesBase(): Promise<FanPogVote[]> {
  return fromSupabase(async () => {
    const { data, error } = await createSupabaseServerClient()
      .from("fan_pog_votes")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    return (data as FanPogVoteRow[]).map((row) => ({
      id: row.id,
      setId: row.set_id,
      matchId: row.match_id,
      playerId: row.player_id,
      teamId: row.team_id,
      createdAt: row.created_at,
    }));
  }, []);
}

async function getFanMatchPredictionsBase(matchId?: string): Promise<FanMatchPrediction[]> {
  return fromSupabase(async () => {
    let query = createSupabaseServerClient()
      .from("fan_match_predictions")
      .select("id, match_id, team_id, voter_key, created_at")
      .order("created_at", { ascending: false });

    if (matchId) {
      query = query.eq("match_id", matchId);
    }

    const { data, error } = await query;

    if (error) {
      throw error;
    }

    return (data as FanMatchPredictionRow[]).map((row) => ({
      id: row.id,
      matchId: row.match_id,
      teamId: row.team_id,
      voterKey: row.voter_key,
      createdAt: row.created_at,
    }));
  }, []);
}

type PlayerSocialPostRow = {
  id: string;
  player_id: string;
  team_id: string | null;
  platform: string;
  post_id: string | null;
  caption: string | null;
  source_url: string;
  image_url: string | null;
  likes_count: number | null;
  comments_count: number | null;
  posted_at: string | null;
  scraped_at: string;
  created_at: string;
};

function mapPlayerSocialPost(row: PlayerSocialPostRow): PlayerSocialPost {
  return {
    id: row.id,
    playerId: row.player_id,
    teamId: row.team_id ?? undefined,
    platform: row.platform as PlayerSocialPost["platform"],
    postId: row.post_id ?? undefined,
    caption: row.caption ?? "",
    sourceUrl: row.source_url,
    imageUrl: row.image_url ?? undefined,
    likesCount: row.likes_count ?? undefined,
    commentsCount: row.comments_count ?? undefined,
    postedAt: row.posted_at ?? undefined,
    scrapedAt: row.scraped_at,
  };
}

async function getTeamInstagramFeedBase(
  teamId: string,
  playerIds: string[],
  limit?: number,
  offsets?: FanFeedOffsets,
  ownerId?: string,
): Promise<{ teamPosts: TeamSocialPost[]; playerPosts: PlayerSocialPost[] }> {
  return fromSupabase(async () => {
    const supabase = createSupabaseServerClient();
    const teamPostsQuery = supabase
      .from("team_social_posts")
      .select("*")
      .eq("team_id", teamId)
      .eq("platform", "instagram")
      .order("published_at", { ascending: false, nullsFirst: false });
    let playerPostsQuery = supabase
      .from("player_social_posts")
      .select("*")
      .eq("team_id", teamId)
      .in("player_id", playerIds)
      .eq("platform", "instagram")
      .order("posted_at", { ascending: false, nullsFirst: false });

    if (ownerId && ownerId !== "team") playerPostsQuery = playerPostsQuery.eq("player_id", ownerId);
    const [teamResult, playerResult] = await Promise.all([
      ownerId && ownerId !== "team" ? Promise.resolve({ data: [], error: null }) : offsets && limit ? teamPostsQuery.order("id").range(offsets.team, offsets.team + limit - 1) : limit ? teamPostsQuery.limit(limit) : teamPostsQuery,
      playerIds.length === 0 || ownerId === "team"
        ? Promise.resolve({ data: [], error: null })
        : offsets && limit ? playerPostsQuery.order("id").range(offsets.player, offsets.player + limit - 1) : limit ? playerPostsQuery.limit(limit) : playerPostsQuery,
    ]);

    if (teamResult.error) throw teamResult.error;
    if (playerResult.error) throw playerResult.error;

    return {
      teamPosts: (teamResult.data as TeamSocialPostRow[]).map((row) => ({
        id: row.id,
        teamId: row.team_id,
        platform: row.platform as TeamSocialPost["platform"],
        title: row.title,
        content: row.content ?? "",
        sourceUrl: row.source_url,
        thumbnailUrl: row.thumbnail_url ?? undefined,
        publishedAt: row.published_at ?? "",
      })),
      playerPosts: ((playerResult.data ?? []) as PlayerSocialPostRow[]).map(mapPlayerSocialPost),
    };
  }, { teamPosts: [], playerPosts: [] });
}

type InstagramStoryRow = {
  id: string;
  owner_type: string;
  owner_id: string;
  team_id: string | null;
  story_pk: string;
  media_url: string;
  media_type: string;
  thumbnail_url: string | null;
  expires_at: string;
  taken_at: string | null;
  scraped_at: string;
};

function mapInstagramStory(row: InstagramStoryRow): InstagramStory {
  return {
    id: row.id,
    ownerType: row.owner_type as InstagramStory["ownerType"],
    ownerId: row.owner_id,
    teamId: row.team_id ?? undefined,
    storyPk: row.story_pk,
    mediaUrl: row.media_url,
    mediaType: row.media_type as InstagramStory["mediaType"],
    thumbnailUrl: row.thumbnail_url ?? undefined,
    expiresAt: row.expires_at,
    takenAt: row.taken_at ?? undefined,
    scrapedAt: row.scraped_at,
  };
}

async function getInstagramStoriesBase(
  teamId: string,
  playerIds: string[],
): Promise<InstagramStory[]> {
  return fromSupabase(async () => {
    const supabase = createSupabaseServerClient();
    const now = new Date().toISOString();

    const [teamResult, playerResult] = await Promise.all([
      supabase
        .from("instagram_stories")
        .select("*")
        .eq("owner_type", "team")
        .eq("owner_id", teamId)
        .gt("expires_at", now)
        .order("taken_at", { ascending: false }),
      playerIds.length === 0
        ? Promise.resolve({ data: [], error: null })
        : supabase
            .from("instagram_stories")
            .select("*")
            .eq("owner_type", "player")
            .in("owner_id", playerIds)
            .gt("expires_at", now)
            .order("taken_at", { ascending: false }),
    ]);

    if (teamResult.error) throw teamResult.error;
    if (playerResult.error) throw playerResult.error;

    return [
      ...(teamResult.data as InstagramStoryRow[]).map(mapInstagramStory),
      ...((playerResult.data ?? []) as InstagramStoryRow[]).map(mapInstagramStory),
    ].sort((a, b) => {
      const ta = a.takenAt ? new Date(a.takenAt).getTime() : 0;
      const tb = b.takenAt ? new Date(b.takenAt).getTime() : 0;
      return tb - ta;
    });
  }, []);
}

// React cache only deduplicates within one render. These public reference lists
// are shared across routes/users, so also reuse them across requests for a short
// window. The short TTL bounds staleness for admin edits and scheduled syncs.
const getTeamStandingsShared = unstable_cache(getTeamStandingsBase, ["lck-team-standings"], { revalidate: 30 });
const getTeamsShared = unstable_cache(getTeamsBase, ["lck-teams"], { revalidate: 30 });
const getAllTeamsShared = unstable_cache(getAllTeamsBase, ["lck-all-teams"], { tags: ["lck-all-teams"], revalidate: 30 });
export const ROSTER_PLAYERS_TAG = "lck-roster-players";
const getPlayersShared = unstable_cache(getPlayersBase, [ROSTER_PLAYERS_TAG], { tags: [ROSTER_PLAYERS_TAG], revalidate: 30 });
const getAllPlayersShared = unstable_cache(getAllPlayersBase, ["lck-all-players"], { revalidate: 30 });
const getTournamentsShared = unstable_cache(getTournamentsBase, ["lck-tournaments-compact-labels"], { revalidate: 30 });
const getMatchesShared = unstable_cache(getMatchesBase, ["lck-matches"], { revalidate: 30 });
const getMatchesByMonthShared = unstable_cache(getMatchesByMonthBase, ["lck-matches-by-month"], { revalidate: 30 });
const getMatchesInRangeShared = unstable_cache(getMatchesInRangeBase, ["lck-matches-in-range"], { revalidate: 30 });
const getMatchesByTeamIdShared = unstable_cache(getMatchesByTeamIdBase, ["lck-matches-by-team"], { revalidate: 30 });
const getSetsShared = unstable_cache(getSetsBase, ["lck-sets"], { revalidate: 30 });

// 요청(render) 내 동일 인자 재호출도 dedupe한다.
export const getTeamStandings = cache(getTeamStandingsShared);
export const getTeams = cache(getTeamsShared);
export const getAllTeams = cache(getAllTeamsShared);
export const getPlayerAwards = cache(getPlayerAwardsBase);
export const getTeamAwards = cache(getTeamAwardsBase);
export const getTeamsSortedByRank = cache(getTeamsSortedByRankBase);
export const getTeamById = cache(getTeamByIdBase);
export const getTeamBySlug = cache(getTeamBySlugBase);
export const getTeamByFanSiteHost = cache(getTeamByFanSiteHostBase);
export const getTeamIdentityHistories = cache(getTeamIdentityHistoriesBase);
export const getPlayers = cache(getPlayersShared);
export const getRetiredPlayers = cache(getRetiredPlayersBase);
export const getPlayersByTeamId = cache(getPlayersByTeamIdBase);
export const getChallengersPlayers = cache(getChallengersPlayersBase);
export const getPlayerCareerHistories = cache(getPlayerCareerHistoriesBase);
export const getAllPlayers = cache(getAllPlayersShared);
export const getTournaments = cache(getTournamentsShared);
export const getStages = cache(getStagesBase);
export const getBracketStages = cache(getBracketStagesBase);
export const getPlayerBySlug = cache(getPlayerBySlugBase);
export const getPlayerById = cache(getPlayerByIdBase);
export const getMatches = cache(getMatchesShared);
export const getMatchesByMonth = cache(getMatchesByMonthShared);
export const getMatchesInRange = cache(getMatchesInRangeShared);
export const getMatchesByTeamId = cache(getMatchesByTeamIdShared);
export const getMatchById = cache(getMatchByIdBase);
export const getSetsByMatchId = cache(getSetsByMatchIdBase);
export const getSetDataCompletionBySetId = cache(getSetDataCompletionBySetIdBase);
export const getSets = cache(getSetsShared);
export const getMatchVodsByMatchId = cache(getMatchVodsByMatchIdBase);
export const getSetById = cache(getSetByIdBase);
export const getChampions = cache(getChampionsBase);
export const getSetPicksBans = cache(getSetPicksBansBase);
export const getPlayerStatLines = cache(getPlayerStatLinesBase);
export const getPlayerStatLinesByTeam = cache(getPlayerStatLinesByTeamBase);
export const getTeamNews = cache(getTeamNewsBase);
export const getFanVideoFeed = cache(getFanVideoFeedBase);
export const getCommunityPosts = cache(getCommunityPostsBase);
export const getLatestTeamVideos = cache(getLatestTeamVideosBase);
export const getHomeHeroSlides = cache(getHomeHeroSlidesBase);
export const getTeamEngagementStatus = cache(getTeamEngagementStatusBase);
export const getTeamFanCount = cache(getTeamFanCountBase);
export const getAllTeamVideos = cache(getAllTeamVideosBase);
export const getHubCommunityPosts = cache(getHubCommunityPostsBase);
export const getFanRatings = cache(getFanRatingsBase);
export const getFanRatingsByMatchId = cache(getFanRatingsByMatchIdBase);
export const getFanRatingsByTeamId = cache(getFanRatingsByTeamIdBase);
export const getTimelineEvents = cache(getTimelineEventsBase);
export const getPlayerBuildEvents = cache(getPlayerBuildEventsBase);
export const getTimelineFrames = cache(getTimelineFramesBase);
export const getFanPogVotes = cache(getFanPogVotesBase);
export const getFanMatchPredictions = cache(getFanMatchPredictionsBase);
export const getTeamInstagramFeed = cache(getTeamInstagramFeedBase);
export const getInstagramStories = cache(getInstagramStoriesBase);

// Admin lists are paged at the database. Keep these uncached across requests so
// a successful edit/delete is visible on the next navigation.
export async function getAdminNewsPage(options: {
  type: "video" | "post"; query: string; sort: string; page?: string;
}) {
  const { type, sort } = options;
  const titlePattern = `%${options.query.replace(/[\\%_]/g, "\\$&")}%`;
  const column = sort.startsWith("views") ? "view_count" : sort === "title_asc" ? "title"
    : type === "video" ? "published_at" : "created_at";
  const ascending = sort.endsWith("_asc");
  const supabase = createSupabaseServerClient();
  if (type === "video") {
    const result = await readAdminPage(options.page, 20, (from, to) => {
      let query = supabase.from("team_videos")
        .select("id, team_id, platform, title, video_url, youtube_video_id, embed_url, thumbnail_url, published_at, view_count", { count: "exact" });
      if (options.query) query = query.ilike("title", titlePattern);
      return query.order(column, { ascending, nullsFirst: false }).order("id").range(from, to);
    });
    return { ...result, videos: (result.rows as TeamVideoRow[]).map(mapTeamVideo), posts: [] as CommunityPost[] };
  }
  const result = await readAdminPage(options.page, 20, (from, to) => {
    let query = supabase.from("community_posts")
      .select("id, board_type, site_scope, team_id, title, content, like_count, comment_count, view_count, created_at", { count: "exact" })
      .is("deleted_at", null);
    if (options.query) query = query.ilike("title", titlePattern);
    return query.order(column, { ascending, nullsFirst: false }).order("id").range(from, to);
  });
  return { ...result, posts: (result.rows as CommunityPostRow[]).map(mapCommunityPost), videos: [] as TeamVideo[] };
}

export async function getAdminMatchesPage(tournamentIds: string[], page?: string) {
  if (!tournamentIds.length) return { rows: [] as Match[], totalCount: 0, totalPages: 1, page: 1 };
  const supabase = createSupabaseServerClient();
  const result = await readAdminPage(page, ADMIN_PAGE_SIZE, (from, to) => supabase.from("matches")
    .select(MATCH_COLUMNS, { count: "exact" }).in("tournament_id", tournamentIds)
    .order("match_date", { ascending: false }).order("id").range(from, to));
  return { ...result, rows: (result.rows as MatchRow[]).map(mapMatch) };
}

export async function getMatchesByTournamentIds(tournamentIds: string[]) {
  if (!tournamentIds.length) return [];
  const supabase = createSupabaseServerClient();
  const rows = await collectCountedKeysetPages<MatchRow>(async (afterId) => {
    let query = supabase.from("matches").select(MATCH_COLUMNS, { count: "exact" })
      .in("tournament_id", tournamentIds).order("id").limit(500);
    if (afterId) query = query.gt("id", afterId);
    const { data, error, count } = await query;
    if (error) throw error;
    return { rows: (data ?? []) as MatchRow[], count };
  });
  return rows.map(mapMatch).sort((a, b) => a.matchDate.localeCompare(b.matchDate));
}

export async function getAdminSetsPage(page?: string) {
  const supabase = createSupabaseServerClient();
  const result = await readAdminPage(page, ADMIN_PAGE_SIZE, (from, to) => supabase.from("sets")
    .select("id, match_id, set_number, status, winner_team_id, blue_team_id, red_team_id, blue_kills, red_kills, blue_gold, red_gold", { count: "exact" })
    .order("created_at", { ascending: false }).order("id").range(from, to));
  return { ...result, rows: result.rows.map((row) => ({
    id: row.id as string,
    matchId: row.match_id as string,
    setNumber: row.set_number as number,
    status: normalizeSetStatus(row.status),
    winnerTeamId: row.winner_team_id as string | null,
    blueTeamId: row.blue_team_id as string | null,
    redTeamId: row.red_team_id as string | null,
    blueKills: row.blue_kills as number | null,
    redKills: row.red_kills as number | null,
    blueGold: row.blue_gold as number | null,
    redGold: row.red_gold as number | null,
  })) };
}

export async function getAdminMatchOptions() {
  const supabase = createSupabaseServerClient();
  type Row = { id: string; name: string; leaguepedia_match_id: string | null; match_date: string };
  const rows = await collectCountedKeysetPages<Row>(async (afterId) => {
    let query = supabase.from("matches").select("id, name, leaguepedia_match_id, match_date", { count: "exact" })
      .order("id").limit(500);
    if (afterId) query = query.gt("id", afterId);
    const { data, error, count } = await query;
    if (error) throw error;
    return { rows: (data ?? []) as Row[], count };
  });
  return rows.sort((a, b) => a.match_date.localeCompare(b.match_date)).map((row) => ({
    id: row.id, name: row.name, leaguepediaMatchId: row.leaguepedia_match_id,
  }));
}

export async function getAdminRosterSummary(teamIds: string[]) {
  const summary = new Map<string, { playerCount: number; missingImages: number }>();
  if (!teamIds.length) return summary;
  const supabase = createSupabaseServerClient();
  type Row = { id: string; team_id: string; profile_image_url: string | null };
  const rows = await collectCountedKeysetPages<Row>(async (afterId) => {
    let query = supabase.from("players")
      .select("id, team_id, profile_image_url", { count: "exact" })
      .in("team_id", teamIds).or("is_active.eq.true,is_active.is.null").order("id").limit(500);
    if (afterId) query = query.gt("id", afterId);
    const { data, error, count } = await query;
    if (error) throw error;
    return { rows: (data ?? []) as Row[], count };
  });
  for (const row of rows) {
    const counts = summary.get(row.team_id) ?? { playerCount: 0, missingImages: 0 };
    counts.playerCount += 1;
    if (!row.profile_image_url) counts.missingImages += 1;
    summary.set(row.team_id, counts);
  }
  return summary;
}

const ADMIN_RATING_COLUMNS = "id, set_id, match_id, player_id, team_id, rating, review, created_at, author_id, blinded_at";

export async function getAdminRatingsPage(page?: string) {
  const supabase = createSupabaseServerClient();
  const result = await readAdminPage(page, ADMIN_PAGE_SIZE, (from, to) => supabase.from("fan_ratings")
    .select(`${ADMIN_RATING_COLUMNS}, players(name)`, { count: "exact" }).order("created_at", { ascending: false }).order("id").range(from, to));
  // These screens display scores/reviews, not author ranks or reaction counts.
  return { ...result, rows: (result.rows as unknown as (FanRatingRow & { players: { name: string } | null })[])
    .map((row) => ({ ...mapFanRating(row), playerName: row.players?.name ?? "-" })) };
}

export async function getAdminSetRatings(setId: string) {
  const supabase = createSupabaseServerClient();
  const rows = await collectCountedKeysetPages<FanRatingRow>(async (afterId) => {
    let query = supabase.from("fan_ratings").select(ADMIN_RATING_COLUMNS, { count: "exact" })
      .eq("set_id", setId).order("id").limit(500);
    if (afterId) query = query.gt("id", afterId);
    const { data, error, count } = await query;
    if (error) throw error;
    return { rows: (data ?? []) as FanRatingRow[], count };
  });
  return rows.map((row) => mapFanRating(row));
}
