// 게시판 트랙 데이터 계층(읽기/쓰기).
// lib/data/lck.ts 의 읽기 함수와 별개로 이 트랙 전용 read/write 를 둔다.
// 쓰기는 항상 author_id/user_id 를 getCurrentUser().id 로 채운다(서버 액션에서 사용).

import { cache } from "react";
import { MAX_COMMENT_REPLY_DEPTH, retainCommentAncestors } from "@/packages/contracts/src/community-comment-thread";
import { canQuerySupabase, createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { extractPlainText, extractThumbnail } from "@/lib/community/extract-thumbnail";
import { AI_MODERATOR_NAME } from "@/lib/community/moderation-labels";
import type { BoardScope } from "@/lib/community/boards";
import { DEFAULT_TIER, type Tier } from "@/lib/rank/config";
import { getPublicRankProfiles } from "@/lib/rank/public-profile";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getCurrentIpKey } from "@/lib/community/guest-identity";
import { getBlockedCommunityUserIds } from "@/lib/data/community-users";
import { getBlockedCommunityGuestKeys } from "@/lib/data/community-guests";
import { getTeams } from "@/lib/data/lck";
import { getRenderableMiniconItemsById } from "@/lib/data/minicons";
import type { CommentMinicon } from "@/lib/minicons/types";
import type {
  BlindSource,
  CommunityAuthorCommentItem,
  CommunityAuthorTeam,
  CommunityCommentItem,
  CommunityPostDetail,
  ReactionKind,
  ReactionState,
  ReactionTarget,
} from "@/lib/community/types";

async function authorTeamsByFavoriteId(): Promise<Map<string, CommunityAuthorTeam>> {
  const teams = await getTeams();
  return new Map(
    teams.map((team) => [
      team.id,
      {
        id: team.id,
        slug: team.slug,
        name: team.name,
        shortName: team.shortName,
        logoUrl: team.logoUrl,
        logoWhiteUrl: team.logoWhiteUrl,
        useWhiteLogoOnDark: team.useWhiteLogoOnDark,
        primaryColor: team.primaryColor,
      },
    ]),
  );
}

type PostRow = {
  id: string;
  board_type: string;
  site_scope: BoardScope;
  team_id: string | null;
  title: string;
  content: string;
  author_id: string | null;
  guest_nickname: string | null;
  guest_ip_label: string | null;
  guest_key: string | null;
  like_count: number;
  dislike_count: number | null;
  comment_count: number;
  view_count: number;
  report_count: number | null;
  created_at: string;
  hot_at: string | null;
  is_notice: boolean | null;
  is_global_notice: boolean;
  blinded_at: string | null;
  blinded_source: BlindSource | null;
  deleted_at: string | null;
};

type CommentRow = {
  id: string;
  post_id: string;
  parent_id: string | null;
  author_id: string | null;
  guest_nickname: string | null;
  guest_ip_label: string | null;
  guest_key: string | null;
  content_kind: "text" | "minicon";
  content: string;
  minicon_item_id: string | null;
  minicon_item_id_2: string | null;
  like_count: number;
  dislike_count: number | null;
  created_at: string;
  blinded_at: string | null;
  blinded_source: BlindSource | null;
  deleted_at: string | null;
};

const POST_COLUMNS =
  "id, board_type, site_scope, team_id, title, content, author_id, guest_nickname, guest_ip_label, guest_key, like_count, dislike_count, comment_count, view_count, report_count, created_at, hot_at, is_notice, is_global_notice, blinded_at, blinded_source, deleted_at";

const COMMENT_COLUMNS =
  "id, post_id, parent_id, author_id, guest_nickname, guest_ip_label, guest_key, content_kind, content, minicon_item_id, minicon_item_id_2, like_count, dislike_count, created_at, blinded_at, blinded_source, deleted_at";

export const COMMUNITY_PAGE_SIZE = 15;
export const COMMUNITY_AUTHOR_PAGE_SIZE = 10;
const RECENT_POST_LIMIT = 30;
const NOTICE_LIMIT = 10;
const POPULAR_CANDIDATE_LIMIT = 15;

export type BoardPostPage = {
  posts: CommunityPostDetail[];
  notices: CommunityPostDetail[];
  popularPosts: CommunityPostDetail[];
  page: number;
  totalPages: number;
  totalCount: number;
};

async function blockedAuthorsForCurrentUser(): Promise<{ users: Set<string>; guests: Set<string> }> {
  const user = await getCurrentUser();
  if (!user) return { users: new Set(), guests: new Set() };
  const [users, guests] = await Promise.all([
    getBlockedCommunityUserIds(user.id),
    getBlockedCommunityGuestKeys(user.id),
  ]);
  return { users, guests };
}

function isBlockedAuthor(
  row: { author_id: string | null; guest_key: string | null },
  blocked: { users: Set<string>; guests: Set<string> },
): boolean {
  return Boolean(
    (row.author_id && blocked.users.has(row.author_id))
    || (row.guest_key && blocked.guests.has(row.guest_key)),
  );
}

function mapPost(
  row: PostRow,
  authorName: string | null = null,
  authorImageUrl: string | null = null,
  authorTier: Tier = DEFAULT_TIER,
  authorTeam: CommunityAuthorTeam | null = null,
): CommunityPostDetail {
  return {
    id: row.id,
    boardType: row.board_type,
    siteScope: row.site_scope,
    teamId: row.team_id,
    title: row.title,
    content: row.content,
    authorId: row.author_id,
    authorName: row.author_id ? authorName : row.guest_nickname,
    authorImageUrl,
    authorTier,
    authorTeam: row.author_id ? authorTeam : null,
    guestKey: row.guest_key,
    guestIpLabel: row.guest_ip_label,
    likeCount: row.like_count,
    dislikeCount: row.dislike_count ?? 0,
    commentCount: row.comment_count,
    viewCount: row.view_count,
    reportCount: row.report_count ?? 0,
    createdAt: row.created_at,
    hotAt: row.hot_at,
    isNotice: row.is_notice ?? false,
    isGlobalNotice: row.is_global_notice,
    blindedAt: row.blinded_at,
    blindedSource: row.blinded_source,
    deletedAt: row.deleted_at,
    thumbnailUrl: extractThumbnail(row.content),
    excerpt: extractPlainText(row.content),
  };
}

async function mapPostsWithAuthors(rows: PostRow[]): Promise<CommunityPostDetail[]> {
  const authorIds = [...new Set(rows.flatMap((row) => (row.author_id ? [row.author_id] : [])))];
  if (authorIds.length === 0) return rows.map((row) => mapPost(row));

  const [profiles, teamsById] = await Promise.all([getPublicRankProfiles(authorIds), authorTeamsByFavoriteId()]);
  return rows.map((row) => {
    const profile = row.author_id ? profiles.get(row.author_id) : undefined;
    const authorTeam = profile?.favoriteTeamId ? teamsById.get(profile.favoriteTeamId) ?? null : null;
    return mapPost(row, profile?.nickname ?? null, profile?.profileImageUrl ?? null, profile?.tier, authorTeam);
  });
}

function mapComment(
  row: CommentRow,
  authorName: string | null = null,
  authorImageUrl: string | null = null,
  authorTier: Tier = DEFAULT_TIER,
  authorTeam: CommunityAuthorTeam | null = null,
  minicons: CommentMinicon[] = [],
): CommunityCommentItem {
  return {
    id: row.id,
    postId: row.post_id,
    parentId: row.parent_id,
    authorId: row.author_id,
    authorName: row.author_id ? authorName : row.guest_nickname,
    authorImageUrl,
    authorTier,
    authorTeam: row.author_id ? authorTeam : null,
    guestKey: row.guest_key,
    guestIpLabel: row.guest_ip_label,
    contentKind: row.content_kind,
    // 삭제된 댓글 본문은 클라이언트로 내려보내지 않는다(답글 유지를 위한 자리표시만 필요).
    content: row.deleted_at ? "" : row.content,
    minicons: row.deleted_at ? [] : minicons,
    likeCount: row.like_count,
    dislikeCount: row.dislike_count ?? 0,
    createdAt: row.created_at,
    blindedAt: row.blinded_at,
    blindedSource: row.blinded_source,
    deletedAt: row.deleted_at,
  };
}

async function mapCommentsWithAuthors(rows: CommentRow[]): Promise<CommunityCommentItem[]> {
  const authorIds = [...new Set(rows.flatMap((row) => (row.author_id ? [row.author_id] : [])))];
  const miniconIds = rows.flatMap((row) => [row.minicon_item_id, row.minicon_item_id_2].filter((id): id is string => Boolean(id)));
  const [profiles, teamsById, minicons] = await Promise.all([
    authorIds.length > 0 ? getPublicRankProfiles(authorIds) : Promise.resolve(new Map()),
    authorIds.length > 0 ? authorTeamsByFavoriteId() : Promise.resolve(new Map()),
    getRenderableMiniconItemsById(miniconIds),
  ]);
  return rows.map((row) => {
    const profile = row.author_id ? profiles.get(row.author_id) : undefined;
    const authorTeam = profile?.favoriteTeamId ? teamsById.get(profile.favoriteTeamId) ?? null : null;
    const commentMinicons = [row.minicon_item_id, row.minicon_item_id_2]
      .flatMap((id) => id && minicons.has(id) ? [minicons.get(id)!] : []);
    return mapComment(row, profile?.nickname ?? null, profile?.profileImageUrl ?? null, profile?.tier, authorTeam, commentMinicons);
  });
}

/** 홈/상세 보조 영역용 최근 글. 전체 피드는 getBoardPostPage를 사용한다. */
export const getBoardPosts = cache(async function getBoardPosts(params: {
  scope: BoardScope;
  boardType?: string | null;
  teamId?: string | null;
  limit?: number;
  hotOnly?: boolean;
}): Promise<CommunityPostDetail[]> {
  if (!canQuerySupabase()) return [];

  const limit = Math.min(Math.max(1, params.limit ?? RECENT_POST_LIMIT), 50);

  let query = createSupabaseServerClient()
    .from("community_posts")
    .select(POST_COLUMNS)
    .eq("site_scope", params.scope)
    .is("deleted_at", null)
    .or("is_notice.is.null,is_notice.eq.false")
    .order(params.hotOnly ? "hot_at" : "created_at", { ascending: false, nullsFirst: false })
    .limit(limit);

  if (params.boardType) {
    query = query.eq("board_type", params.boardType);
  }

  if (params.scope === "team" && params.teamId) {
    query = query.eq("team_id", params.teamId);
  }

  if (params.hotOnly) {
    query = query.not("hot_at", "is", null);
  }

  const { data, error } = await query;
  if (error) throw error;
  const blocked = await blockedAuthorsForCurrentUser();
  const rows = (data as PostRow[]).filter((row) => !isBlockedAuthor(row, blocked));
  return mapPostsWithAuthors(rows);
});

/**
 * 커뮤니티 피드용 서버 페이지 조회. 예전에는 본문을 포함한 최대 500행을 매 요청마다
 * 내려받아 브라우저에서 검색/필터/페이징했다. 이제 현재 15행과 소수의 공지·인기글
 * 후보만 전송한다.
 */
export const getBoardPostPage = cache(async function getBoardPostPage(params: {
  scope: BoardScope;
  teamId?: string | null;
  boardType?: string | null;
  hotOnly?: boolean;
  search?: string | null;
  page?: number;
}): Promise<BoardPostPage> {
  const requestedPage = Number.isFinite(params.page)
    ? Math.min(10_000, Math.max(1, Math.floor(params.page ?? 1)))
    : 1;
  if (!canQuerySupabase()) {
    return { posts: [], notices: [], popularPosts: [], page: 1, totalPages: 1, totalCount: 0 };
  }

  const client = createSupabaseServerClient();
  const from = (requestedPage - 1) * COMMUNITY_PAGE_SIZE;
  const to = from + COMMUNITY_PAGE_SIZE - 1;

  let postsQuery = client
    .from("community_posts")
    .select(POST_COLUMNS, { count: "exact" })
    .eq("site_scope", params.scope)
    .is("deleted_at", null)
    .or("is_notice.is.null,is_notice.eq.false")
    .order(params.hotOnly ? "hot_at" : "created_at", { ascending: false, nullsFirst: false })
    .range(from, to);

  let noticesQuery = client
    .from("community_posts")
    .select(POST_COLUMNS)
    .eq("site_scope", params.scope)
    .is("deleted_at", null)
    .eq("is_notice", true)
    .eq("is_global_notice", false)
    .order("created_at", { ascending: false })
    .limit(NOTICE_LIMIT);

  const globalNoticesQuery = client
    .from("community_posts")
    .select(POST_COLUMNS)
    .is("deleted_at", null)
    .eq("is_notice", true)
    .eq("is_global_notice", true)
    .order("created_at", { ascending: false })
    .limit(NOTICE_LIMIT);

  let popularQuery = client
    .from("community_posts")
    .select(POST_COLUMNS)
    .eq("site_scope", params.scope)
    .is("deleted_at", null)
    .or("is_notice.is.null,is_notice.eq.false")
    .not("hot_at", "is", null)
    .order("hot_at", { ascending: false })
    .limit(POPULAR_CANDIDATE_LIMIT);

  if (params.scope === "team" && params.teamId) {
    postsQuery = postsQuery.eq("team_id", params.teamId);
    noticesQuery = noticesQuery.eq("team_id", params.teamId);
    popularQuery = popularQuery.eq("team_id", params.teamId);
  }
  if (params.boardType) {
    postsQuery = postsQuery.eq("board_type", params.boardType);
  }
  if (params.hotOnly) {
    postsQuery = postsQuery.not("hot_at", "is", null);
  }

  // .or() accepts PostgREST filter syntax, so strip its structural characters
  // from user input before embedding the ilike alternatives.
  const search = params.search
    ?.trim()
    .replace(/[^\p{L}\p{N}\s_-]/gu, " ")
    .replace(/\s+/g, " ")
    .slice(0, 80);
  if (search) {
    postsQuery = postsQuery.or(`title.ilike.%${search}%,content.ilike.%${search}%`);
  }

  const [postsResult, noticesResult, globalNoticesResult, popularResult, blocked] = await Promise.all([
    postsQuery,
    noticesQuery,
    globalNoticesQuery,
    popularQuery,
    blockedAuthorsForCurrentUser(),
  ]);
  if (postsResult.error) throw postsResult.error;
  if (noticesResult.error) throw noticesResult.error;
  if (globalNoticesResult.error) throw globalNoticesResult.error;
  if (popularResult.error) throw popularResult.error;

  const visible = (rows: PostRow[]) => rows.filter((row) => !isBlockedAuthor(row, blocked));
  const postRows = visible((postsResult.data ?? []) as PostRow[]);
  const noticeRows = visible([...(globalNoticesResult.data ?? []), ...(noticesResult.data ?? [])] as PostRow[]);
  const popularRows = visible((popularResult.data ?? []) as PostRow[]);

  // Resolve author profiles once even when a row appears in more than one group.
  const uniqueRows = [...new Map(
    [...postRows, ...noticeRows, ...popularRows].map((row) => [row.id, row]),
  ).values()];
  const mappedById = new Map((await mapPostsWithAuthors(uniqueRows)).map((post) => [post.id, post]));
  const mapped = (rows: PostRow[]) => rows.flatMap((row) => {
    const post = mappedById.get(row.id);
    return post ? [post] : [];
  });

  const totalCount = postsResult.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / COMMUNITY_PAGE_SIZE));
  if (totalCount > 0 && requestedPage > totalPages) {
    return getBoardPostPage({ ...params, page: totalPages });
  }
  return {
    posts: mapped(postRows),
    notices: mapped(noticeRows),
    popularPosts: mapped(popularRows),
    page: Math.min(requestedPage, totalPages),
    totalPages,
    totalCount,
  };
});

/** 단건 조회(조회수 증가 X — 순수 조회). */
export const getPostById = cache(async function getPostById(
  postId: string,
): Promise<CommunityPostDetail | null> {
  if (!canQuerySupabase()) return null;

  const { data, error } = await createSupabaseServerClient()
    .from("community_posts")
    .select(POST_COLUMNS)
    .eq("id", postId)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  const blocked = await blockedAuthorsForCurrentUser();
  if (isBlockedAuthor(data as PostRow, blocked)) return null;
  return (await mapPostsWithAuthors([data as PostRow]))[0] ?? null;
});

/** 단건 조회 + 조회수 증가. 상세 페이지 진입 시 사용. */
async function incrementPostViewCount(postId: string, viewerIpKey?: string | null): Promise<number | null> {
  if (!canQuerySupabase()) return null;
  try {
    const ipKey = viewerIpKey ?? await getCurrentIpKey().catch(() => null);
    if (!ipKey) return null;
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.rpc("increment_community_post_view_count", { p_post_id: postId, p_viewer_ip_key: ipKey });
    if (typeof data === "number") return data;
    if (error?.code === "PGRST202") {
      const legacy = await admin.rpc("increment_community_post_view_count", { p_post_id: postId });
      if (typeof legacy.data === "number") return legacy.data;
    }
  } catch { /* View accounting is best-effort and must not hide a post. */ }
  return null;
}

export async function getPostByIdAndIncrementView(postId: string, viewerIpKey?: string | null): Promise<CommunityPostDetail | null> {
  const post = await getPostById(postId);
  if (!post) return null;
  const count = await incrementPostViewCount(postId, viewerIpKey);
  return count === null ? post : { ...post, viewCount: count };
}

/** Web rendering must not wait for best-effort view accounting. */
export async function recordPostView(postId: string, viewerIpKey: string | null) {
  if (viewerIpKey) await incrementPostViewCount(postId, viewerIpKey);
}

/** 댓글 목록 조회(오래된 순). */
export const getPostCommentThread = cache(async function getPostCommentThread(
  postId: string,
): Promise<{ comments: CommunityCommentItem[]; deletedCommentIds: string[] }> {
  if (!canQuerySupabase()) return { comments: [], deletedCommentIds: [] };

  const { data, error } = await createSupabaseServerClient()
    .from("community_comments")
    .select(COMMENT_COLUMNS)
    .eq("post_id", postId)
    .order("created_at", { ascending: true });

  if (error) throw error;

  // 삭제된 댓글은 답글이 남아 있는 경우에만 자리표시용으로 유지하고, 아니면 목록에서 제외한다.
  const blocked = await blockedAuthorsForCurrentUser();
  const rows = (data as CommentRow[]).filter(
    (row) => !isBlockedAuthor(row, blocked),
  );
  const visible = retainCommentAncestors(
    rows,
    row => row.parent_id,
    row => Boolean(row.deleted_at),
  );
  return {
    comments: await mapCommentsWithAuthors(visible),
    deletedCommentIds: rows.filter(row => row.deleted_at).map(row => row.id),
  };
});

export const getPostComments = cache(async function getPostComments(postId: string): Promise<CommunityCommentItem[]> {
  return (await getPostCommentThread(postId)).comments;
});

export type CommunityAuthorPage<T> = {
  items: T[];
  page: number;
  totalPages: number;
  totalCount: number;
};

function authorPageNumber(page: number) {
  return Number.isFinite(page) ? Math.min(10_000, Math.max(1, Math.floor(page))) : 1;
}

/** 사용자 프로필의 작성글을 DB에서 현재 페이지 범위만 조회한다. */
export async function getPostsByAuthorPage(
  authorId: string,
  page = 1,
): Promise<CommunityAuthorPage<CommunityPostDetail>> {
  const requestedPage = authorPageNumber(page);
  if (!canQuerySupabase()) return { items: [], page: 1, totalPages: 1, totalCount: 0 };
  const blocked = await blockedAuthorsForCurrentUser();
  if (blocked.users.has(authorId)) return { items: [], page: 1, totalPages: 1, totalCount: 0 };

  const from = (requestedPage - 1) * COMMUNITY_AUTHOR_PAGE_SIZE;
  const { data, error, count } = await createSupabaseServerClient()
    .from("community_posts")
    .select(POST_COLUMNS, { count: "exact" })
    .eq("author_id", authorId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .range(from, from + COMMUNITY_AUTHOR_PAGE_SIZE - 1);
  if (error) throw error;

  const totalCount = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / COMMUNITY_AUTHOR_PAGE_SIZE));
  if (totalCount > 0 && requestedPage > totalPages) return getPostsByAuthorPage(authorId, totalPages);
  return {
    items: await mapPostsWithAuthors((data ?? []) as PostRow[]),
    page: Math.min(requestedPage, totalPages),
    totalPages,
    totalCount,
  };
}

/** 사용자 프로필의 작성 댓글을 공개된 원글과 조인해 현재 페이지 범위만 조회한다. */
export async function getCommentsByAuthorPage(
  authorId: string,
  page = 1,
): Promise<CommunityAuthorPage<CommunityAuthorCommentItem>> {
  const requestedPage = authorPageNumber(page);
  if (!canQuerySupabase()) return { items: [], page: 1, totalPages: 1, totalCount: 0 };
  const blocked = await blockedAuthorsForCurrentUser();
  if (blocked.users.has(authorId)) return { items: [], page: 1, totalPages: 1, totalCount: 0 };

  const from = (requestedPage - 1) * COMMUNITY_AUTHOR_PAGE_SIZE;
  const { data, error, count } = await createSupabaseServerClient()
    .from("community_comments")
    .select(`${COMMENT_COLUMNS}, post:community_posts!inner(id, title, site_scope, team_id)`, { count: "exact" })
    .eq("author_id", authorId)
    .is("deleted_at", null)
    .is("post.deleted_at", null)
    .order("created_at", { ascending: false })
    .range(from, from + COMMUNITY_AUTHOR_PAGE_SIZE - 1);
  if (error) throw error;

  type CommentWithPost = CommentRow & {
    post: { id: string; title: string; site_scope: BoardScope; team_id: string | null };
  };
  const rows = (data ?? []) as unknown as CommentWithPost[];
  const mappedById = new Map((await mapCommentsWithAuthors(rows)).map((comment) => [comment.id, comment]));
  const items = rows.flatMap((row) => {
    const comment = mappedById.get(row.id);
    return comment ? [{
      ...comment,
      postTitle: row.post.title,
      postSiteScope: row.post.site_scope,
      postTeamId: row.post.team_id,
    }] : [];
  });
  const totalCount = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / COMMUNITY_AUTHOR_PAGE_SIZE));
  if (totalCount > 0 && requestedPage > totalPages) return getCommentsByAuthorPage(authorId, totalPages);
  return { items, page: Math.min(requestedPage, totalPages), totalPages, totalCount };
}

/** 탭 배지용 개수만 조회하며 게시글/댓글 본문은 전송하지 않는다. */
export async function getPostsByAuthorCount(authorId: string): Promise<number> {
  if (!canQuerySupabase()) return 0;
  const blocked = await blockedAuthorsForCurrentUser();
  if (blocked.users.has(authorId)) return 0;
  const { error, count } = await createSupabaseServerClient()
    .from("community_posts")
    .select("id", { count: "exact", head: true })
    .eq("author_id", authorId)
    .is("deleted_at", null);
  if (error) throw error;
  return count ?? 0;
}

export async function getCommentsByAuthorCount(authorId: string): Promise<number> {
  if (!canQuerySupabase()) return 0;
  const blocked = await blockedAuthorsForCurrentUser();
  if (blocked.users.has(authorId)) return 0;
  const { error, count } = await createSupabaseServerClient()
    .from("community_comments")
    .select("id, post:community_posts!inner(id)", { count: "exact", head: true })
    .eq("author_id", authorId)
    .is("deleted_at", null)
    .is("post.deleted_at", null);
  if (error) throw error;
  return count ?? 0;
}

/** 글 생성. 로그인 작성자 또는 서버에서 검증한 비회원 신원만 받는다. */
export async function createPost(params: {
  scope: BoardScope;
  boardType: string;
  teamId?: string | null;
  title: string;
  content: string;
  authorId: string | null;
  guest?: { nickname: string; key: string; ipKey: string; ipLabel: string };
  isNotice?: boolean;
  isGlobalNotice?: boolean;
}): Promise<{ id: string }> {
  // 쓰기는 인증 컨텍스트(RLS)가 없는 anon 대신 service-role 로 수행한다.
  // 인가는 호출부(서버 액션)의 getCurrentUser + 본인확인으로 이미 보장된다.
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("community_posts")
    .insert({
      board_type: params.boardType,
      site_scope: params.scope,
      team_id: params.scope === "team" ? params.teamId ?? null : null,
      title: params.title,
      content: params.content,
      author_id: params.authorId,
      guest_nickname: params.guest?.nickname ?? null,
      guest_ip_label: null,
      guest_key: params.guest?.key ?? null,
      is_notice: params.isNotice ?? false,
      is_global_notice: params.isNotice === true && params.isGlobalNotice === true,
    })
    .select("id")
    .single();

  if (error) throw error;
  const id = (data as { id: string }).id;
  if (params.guest) {
    const { error: credentialError } = await supabase
      .from("community_guest_post_credentials")
      .insert({
        post_id: id,
        guest_key: params.guest.key,
        ip_key: params.guest.ipKey,
        ip_label: params.guest.ipLabel,
      });
    if (credentialError) {
      await supabase.from("community_posts").delete().eq("id", id);
      throw credentialError;
    }
  }
  return { id };
}

export async function updatePost(params: {
  postId: string;
  boardType: string;
  title: string;
  content: string;
}): Promise<void> {
  const { error } = await createSupabaseAdminClient()
    .from("community_posts")
    .update({ board_type: params.boardType, title: params.title, content: params.content })
    .eq("id", params.postId);
  if (error) throw error;
}

/**
 * 글 삭제(소프트). 행을 지우지 않고 deleted_at 만 기록한다.
 * 목록/상세에서는 제외되고, 분쟁 대응을 위해 어드민에서 원문 확인·복구가 가능하다.
 */
export async function deletePost(postId: string): Promise<void> {
  const { error } = await createSupabaseAdminClient()
    .from("community_posts")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", postId);
  if (error) throw error;
}

export async function commentReplyError(postId: string, parentId: string | null | undefined): Promise<string | null> {
  if (!parentId) return null;

  const client = createSupabaseServerClient();
  let ancestorId: string | null = parentId;
  for (let depth = 0; ancestorId && depth < MAX_COMMENT_REPLY_DEPTH; depth++) {
    const lookupId: string = ancestorId;
    const { data, error } = await client.from("community_comments")
      .select("parent_id, deleted_at")
      .eq("id", lookupId)
      .eq("post_id", postId)
      .maybeSingle<{ parent_id: string | null; deleted_at: string | null }>();
    if (error) throw error;
    if (!data || (depth === 0 && data.deleted_at)) return "답글을 작성할 댓글을 찾을 수 없습니다.";
    ancestorId = data.parent_id;
  }

  return ancestorId ? "답글은 게시글 댓글에서 두 단계까지 작성할 수 있습니다." : null;
}

/** 댓글 생성. comment_count 증가도 함께 처리. */
export async function createComment(params: {
  postId: string;
  content: string;
  authorId: string | null;
  guest?: { nickname: string; key: string; ipKey: string; ipLabel: string };
  parentId?: string | null;
  contentKind?: "text" | "minicon";
  miniconItemId?: string | null;
  miniconItemId2?: string | null;
}): Promise<{ id: string }> {
  const { data, error } = await createSupabaseAdminClient().rpc("create_community_comment", {
    p_post_id: params.postId,
    p_content: params.content,
    p_author_id: params.authorId,
    p_guest_nickname: params.guest?.nickname ?? null,
    p_guest_key: params.guest?.key ?? null,
    p_guest_ip_key: params.guest?.ipKey ?? null,
    p_guest_ip_label: params.guest?.ipLabel ?? null,
    p_parent_id: params.parentId ?? null,
    p_content_kind: params.contentKind ?? "text",
    p_minicon_item_id: params.miniconItemId ?? null,
    p_minicon_item_id_2: params.miniconItemId2 ?? null,
  });

  if (error) throw error;
  return { id: data as string };
}

export async function getGuestContentPasswordHash(params: {
  postId?: string;
  commentId?: string;
}): Promise<string | null> {
  const targetId = params.postId ?? params.commentId;
  if (!targetId) return null;
  const table = params.postId
    ? "community_guest_post_credentials"
    : "community_guest_comment_credentials";
  const column = params.postId ? "post_id" : "comment_id";
  const { data, error } = await createSupabaseAdminClient()
    .from(table)
    .select("password_hash")
    .eq(column, targetId)
    .maybeSingle();
  if (error) throw error;
  return (data as { password_hash: string } | null)?.password_hash ?? null;
}

export async function deleteGuestComment(commentId: string): Promise<void> {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("community_comments")
    .select("post_id, deleted_at")
    .eq("id", commentId)
    .maybeSingle();
  if (error) throw error;
  const comment = data as { post_id: string; deleted_at: string | null } | null;
  if (!comment || comment.deleted_at) return;
  const { error: deleteError } = await supabase
    .from("community_comments")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", commentId);
  if (deleteError) throw deleteError;
  const { data: post } = await supabase
    .from("community_posts")
    .select("comment_count")
    .eq("id", comment.post_id)
    .maybeSingle();
  const count = (post as { comment_count: number } | null)?.comment_count ?? 0;
  await supabase
    .from("community_posts")
    .update({ comment_count: Math.max(0, count - 1) })
    .eq("id", comment.post_id);
}

export async function updateGuestComment(commentId: string, content: string): Promise<void> {
  const { error } = await createSupabaseAdminClient()
    .from("community_comments")
    .update({ content })
    .eq("id", commentId)
    .eq("content_kind", "text")
    .is("deleted_at", null);
  if (error) throw error;
}

// 리액션(명예/싫어요) 저장소 메타.
// 글/댓글 × 명예/싫어요 조합별로 행 테이블·FK·집계 카운트 위치를 매핑한다.
type ReactionMeta = {
  table: string;
  fk: "post_id" | "comment_id";
  countTable: "community_posts" | "community_comments";
  countCol: "like_count" | "dislike_count";
};

const REACTION_META: Record<ReactionTarget, Record<ReactionKind, ReactionMeta>> = {
  post: {
    honor: { table: "post_honors", fk: "post_id", countTable: "community_posts", countCol: "like_count" },
    dislike: { table: "post_dislikes", fk: "post_id", countTable: "community_posts", countCol: "dislike_count" },
  },
  comment: {
    honor: { table: "comment_honors", fk: "comment_id", countTable: "community_comments", countCol: "like_count" },
    dislike: { table: "comment_dislikes", fk: "comment_id", countTable: "community_comments", countCol: "dislike_count" },
  },
};

export type CommunityReactionActor =
  | { userId: string; guestKey?: never }
  | { userId?: never; guestKey: string };

function reactionActor(actor: CommunityReactionActor): { column: "user_id" | "guest_key"; value: string } {
  return actor.userId
    ? { column: "user_id" as const, value: actor.userId }
    : { column: "guest_key" as const, value: actor.guestKey as string };
}

async function existsReaction(
  target: ReactionTarget,
  kind: ReactionKind,
  targetId: string,
  actor: CommunityReactionActor,
): Promise<boolean> {
  const meta = REACTION_META[target][kind];
  const identity = reactionActor(actor);
  const { data, error } = await createSupabaseAdminClient()
    .from(meta.table)
    .select("id")
    .eq(meta.fk, targetId)
    .eq(identity.column, identity.value)
    .maybeSingle();
  if (error) throw error;
  return !!data;
}

/** 현재 사용자의 대상에 대한 stance(명예/싫어요/없음). */
export const getUserReaction = cache(async function getUserReaction(params: {
  target: ReactionTarget;
  targetId: string;
} & CommunityReactionActor): Promise<ReactionState> {
  if (!canQuerySupabase()) return null;
  if (await existsReaction(params.target, "honor", params.targetId, params)) return "honor";
  if (await existsReaction(params.target, "dislike", params.targetId, params)) return "dislike";
  return null;
});

/** 집계 카운트를 delta 만큼 증감(0 미만으로는 내려가지 않음). */
async function adjustCount(
  supabase: ReturnType<typeof createSupabaseAdminClient>,
  meta: ReactionMeta,
  id: string,
  delta: number,
): Promise<void> {
  const { data, error } = await supabase
    .from(meta.countTable)
    .select(meta.countCol)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  const current = (data as Record<string, number> | null)?.[meta.countCol] ?? 0;
  const { error: updateError } = await supabase
    .from(meta.countTable)
    .update({ [meta.countCol]: Math.max(0, current + delta) })
    .eq("id", id);
  if (updateError) throw updateError;
}

/**
 * 리액션 설정(토글 + 상호 배타).
 * 누른 버튼(kind)이 현재 stance 와 같으면 해제, 아니면 그 stance 로 전환한다.
 * 명예↔싫어요 전환 시 이전 행을 제거하고 새 행을 추가한다.
 * 반환된 before/after 로 호출부에서 작성자 LP 를 반영한다.
 */
export async function setReaction(params: {
  target: ReactionTarget;
  targetId: string;
  kind: ReactionKind;
} & CommunityReactionActor): Promise<{ before: ReactionState; after: ReactionState }> {
  const before = await getUserReaction(params);
  const after: ReactionState = before === params.kind ? null : params.kind;
  if (before === after) return { before, after };

  const supabase = createSupabaseAdminClient();
  const identity = reactionActor(params);

  // 이전 stance 행 제거.
  if (before) {
    const meta = REACTION_META[params.target][before];
    const { data: deleted, error } = await supabase
      .from(meta.table)
      .delete()
      .eq(meta.fk, params.targetId)
      .eq(identity.column, identity.value)
      .select("id");
    if (error) throw error;
    if ((deleted ?? []).length > 0) await adjustCount(supabase, meta, params.targetId, -1);
  }

  // 새 stance 행 추가.
  if (after) {
    const meta = REACTION_META[params.target][after];
    const { error } = await supabase
      .from(meta.table)
      .insert({
        [meta.fk]: params.targetId,
        guest_key: params.guestKey ?? null,
        user_id: params.userId ?? null,
      } as never);
    if (error) throw error;
    await adjustCount(supabase, meta, params.targetId, 1);
  }

  return { before, after };
}

/** 여러 댓글에 대한 현재 사용자 stance 를 한 번에 조회(상세 페이지 초기 상태용). */
export const getUserReactionsForComments = cache(async function getUserReactionsForComments(
  commentIds: string[],
  actor: CommunityReactionActor,
): Promise<Record<string, ReactionState>> {
  const result: Record<string, ReactionState> = {};
  if (!canQuerySupabase() || commentIds.length === 0) return result;
  const supabase = createSupabaseAdminClient();
  const identity = reactionActor(actor);

  const { data: honors, error: honorErr } = await supabase
    .from("comment_honors")
    .select("comment_id")
    .in("comment_id", commentIds)
    .eq(identity.column, identity.value);
  if (honorErr) throw honorErr;
  for (const row of (honors ?? []) as { comment_id: string }[]) {
    result[row.comment_id] = "honor";
  }

  const { data: dislikes, error: dislikeErr } = await supabase
    .from("comment_dislikes")
    .select("comment_id")
    .in("comment_id", commentIds)
    .eq(identity.column, identity.value);
  if (dislikeErr) throw dislikeErr;
  for (const row of (dislikes ?? []) as { comment_id: string }[]) {
    result[row.comment_id] = "dislike";
  }

  return result;
});

/** 리폿 생성. post 또는 comment 중 하나를 대상으로. report_count 증가(글 대상일 때). */
export async function createReport(params: {
  postId?: string | null;
  commentId?: string | null;
  reason?: string | null;
} & (
  | { reporterId: string; reporterGuestKey?: never }
  | { reporterId?: never; reporterGuestKey: string }
)): Promise<{ id: string }> {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("post_reports")
    .insert({
      post_id: params.postId ?? null,
      comment_id: params.commentId ?? null,
      reporter_id: params.reporterId ?? null,
      guest_key: params.reporterGuestKey ?? null,
      reason: params.reason ?? null,
    })
    .select("id")
    .single();

  if (error) throw error;

  if (params.postId) {
    const post = await getPostById(params.postId);
    if (post) {
      await supabase
        .from("community_posts")
        .update({ report_count: post.reportCount + 1 })
        .eq("id", params.postId);
    }
  }

  return { id: (data as { id: string }).id };
}

// ── 운영 설정 / 인기글 승격 / 자동 블라인드 ──────────────────────────────

/** 스코프별 커뮤니티 운영 설정. DB 조회 실패 시 기본값으로 동작한다. */
export type CommunitySettings = {
  /** 인기글 등재 컷: 명예 - 싫어요 가 이 값 이상이면 hot_at 스냅샷. */
  hotCut: number;
  /** 자동 블라인드 임계값: 서로 다른 이용자의 미처리 신고가 이 수에 도달하면 블라인드. */
  blindReportCount: number;
};

const DEFAULT_COMMUNITY_SETTINGS: CommunitySettings = { hotCut: 5, blindReportCount: 3 };

export const getCommunitySettings = cache(async function getCommunitySettings(
  scope: BoardScope,
): Promise<CommunitySettings> {
  if (!canQuerySupabase()) return DEFAULT_COMMUNITY_SETTINGS;

  const { data, error } = await createSupabaseServerClient()
    .from("community_settings")
    .select("hot_cut, blind_report_count")
    .eq("scope", scope)
    .maybeSingle();

  if (error || !data) return DEFAULT_COMMUNITY_SETTINGS;
  const row = data as { hot_cut: number; blind_report_count: number };
  return { hotCut: row.hot_cut, blindReportCount: row.blind_report_count };
});

/**
 * 인기글 승격 판정(리액션 변경 후 호출).
 * 명예 - 싫어요 가 스코프 컷 이상이면 hot_at 을 기록한다.
 * 한 번 등재되면 이후 싫어요가 늘어도 유지된다(스냅샷 — 등락 방지).
 * 블라인드/삭제 상태의 글은 승격하지 않는다.
 */
export async function promotePostIfHot(postId: string): Promise<boolean> {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("community_posts")
    .select("id, site_scope, like_count, dislike_count, hot_at, blinded_at, deleted_at")
    .eq("id", postId)
    .maybeSingle();
  if (error || !data) return false;

  const row = data as Pick<
    PostRow,
    "id" | "site_scope" | "like_count" | "dislike_count" | "hot_at" | "blinded_at" | "deleted_at"
  >;
  if (row.hot_at || row.blinded_at || row.deleted_at) return false;

  const settings = await getCommunitySettings(row.site_scope);
  const net = row.like_count - (row.dislike_count ?? 0);
  if (net < settings.hotCut) return false;

  await supabase
    .from("community_posts")
    .update({ hot_at: new Date().toISOString() })
    .eq("id", postId);
  return true;
}

/**
 * 신고 누적 자동 블라인드 판정(신고 접수 후 호출).
 * 대상의 미처리(pending) 신고 수가 임계값 이상이면 blinded_at 을 기록한다.
 * 신고는 신고자별 유니크(중복 불가)라 행 수 = 서로 다른 신고자 수다.
 * 반환값: 이번 호출로 "새로" 블라인드됐는지(알림 중복 방지용). 누적 신고 수도 함께 돌려준다.
 */
export async function blindTargetIfReported(params: {
  scope: BoardScope;
  postId?: string | null;
  commentId?: string | null;
}): Promise<{ newlyBlinded: boolean; reportCount: number }> {
  const supabase = createSupabaseAdminClient();
  const fk = params.postId ? "post_id" : "comment_id";
  const targetId = params.postId ?? params.commentId;
  if (!targetId) return { newlyBlinded: false, reportCount: 0 };

  const { count, error } = await supabase
    .from("post_reports")
    .select("id", { count: "exact", head: true })
    .eq(fk, targetId)
    .eq("status", "pending");
  if (error || count === null) return { newlyBlinded: false, reportCount: 0 };

  const settings = await getCommunitySettings(params.scope);
  if (count < settings.blindReportCount) return { newlyBlinded: false, reportCount: count };

  const table = params.postId ? "community_posts" : "community_comments";
  const { data: updated } = await supabase
    .from(table)
    .update({ blinded_at: new Date().toISOString(), blinded_source: "report" })
    .eq("id", targetId)
    .is("blinded_at", null)
    .select("id");
  return { newlyBlinded: (updated ?? []).length > 0, reportCount: count };
}

/**
 * AI 검수 위반 판정 적용: 대상 블라인드 + 신고함에 AI 신고 행 등록.
 * 자동 조치는 블라인드까지만 — 삭제/LP 차감은 어드민 신고함에서 사람이 확정한다.
 * 같은 대상에 미처리 AI 신고가 이미 있으면 중복 등록하지 않는다(수정 재검수 대비).
 * 반환값: 이번 호출로 "새로" 등록됐는지(알림 중복 방지용).
 */
export async function applyAiFlag(params: {
  postId?: string | null;
  commentId?: string | null;
  category: string;
  detail?: string;
}): Promise<boolean> {
  const targetId = params.postId ?? params.commentId;
  if (!targetId) return false;

  const supabase = createSupabaseAdminClient();
  const fk = params.postId ? "post_id" : "comment_id";
  const table = params.postId ? "community_posts" : "community_comments";

  await supabase
    .from(table)
    .update({ blinded_at: new Date().toISOString(), blinded_source: "ai" })
    .eq("id", targetId)
    .is("blinded_at", null);

  const { data: existing } = await supabase
    .from("post_reports")
    .select("id")
    .eq(fk, targetId)
    .eq("source", "ai")
    .eq("status", "pending")
    .limit(1)
    .maybeSingle();
  if (existing) return false;

  const reason = params.detail
    ? `[${AI_MODERATOR_NAME}] ${params.category} — ${params.detail}`
    : `[${AI_MODERATOR_NAME}] ${params.category}`;
  const { error } = await supabase.from("post_reports").insert({
    post_id: params.postId ?? null,
    comment_id: params.commentId ?? null,
    reporter_id: null,
    source: "ai",
    reason,
  });
  if (error) {
    console.warn("[ai-moderation] AI 신고 등록 실패", error.message);
    return false;
  }
  return true;
}

/** 단건 댓글 조회(리폿 대상 작성자 확인용). */
export const getCommentById = cache(async function getCommentById(
  commentId: string,
): Promise<CommunityCommentItem | null> {
  if (!canQuerySupabase()) return null;

  const { data, error } = await createSupabaseServerClient()
    .from("community_comments")
    .select(COMMENT_COLUMNS)
    .eq("id", commentId)
    .maybeSingle();

  if (error) throw error;
  return data ? (await mapCommentsWithAuthors([data as CommentRow]))[0] ?? null : null;
});
