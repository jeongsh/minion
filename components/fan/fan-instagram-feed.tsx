"use client";

import { useLocale } from "next-intl";

import { Copy, useCopy } from "@/components/i18n";
import Link from "next/link";
import { ControlledDialog, dialogBodyClassName, DialogSheetHeader } from "@/components/responsive/adaptive-dialog";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { FanFeedTabs, buildOwnerTabs } from "@/components/fan/fan-feed-tabs";
import {
  InstagramIcon,
  InstagramPostModal,
  proxyUrl,
  relativeTime,
} from "@/components/fan/instagram-post-modal";
import { useMediaPages, type MediaPagination } from "@/components/fan/use-media-pages";
import type { MediaPage, MediaTab } from "@/lib/fan/media-feed";
import { preloadImage } from "@/lib/preload-image";
import type { InstagramStory, Player, PlayerSocialPost, TeamSocialPost } from "@/lib/types";

// ─── 타입 ──────────────────────────────────────────────────────

type PostItem = {
  id: string;
  ownerType: "team" | "player";
  ownerName: string;
  caption: string;
  imageUrl?: string;
  sourceUrl: string;
  postedAt?: string;
  likesCount?: number;
};

type StoryItem = InstagramStory & { ownerName: string; ownerImageUrl?: string };

const PREVIEW_LIMIT = 4;
const MOBILE_GRID_COLUMNS = 3;
const DESKTOP_GRID_COLUMNS = 5;
const DESKTOP_GRID_QUERY = "(min-width: 1024px)";

function subscribeToGridColumns(onStoreChange: () => void) {
  const mediaQuery = window.matchMedia(DESKTOP_GRID_QUERY);
  mediaQuery.addEventListener("change", onStoreChange);
  return () => mediaQuery.removeEventListener("change", onStoreChange);
}

function getGridColumns() {
  return window.matchMedia(DESKTOP_GRID_QUERY).matches
    ? DESKTOP_GRID_COLUMNS
    : MOBILE_GRID_COLUMNS;
}

function useGridColumns() {
  return useSyncExternalStore(
    subscribeToGridColumns,
    getGridColumns,
    () => MOBILE_GRID_COLUMNS,
  );
}

// ─── 유틸 ──────────────────────────────────────────────────────

function preloadPostImages(posts: PostItem[]) {
  const urls = posts.flatMap((post) => {
    const url = proxyUrl(post.imageUrl);
    return url ? [url] : [];
  });
  return Promise.all(urls.map((url) => preloadImage(url)));
}

// ─── 스토리 뷰어 (모달) ─────────────────────────────────────────

function StoryViewer({
  stories,
  startIndex,
  onClose,
}: {
  stories: StoryItem[];
  startIndex: number;
  onClose: () => void;
}) {
  const locale = useLocale();
  const [index, setIndex] = useState(startIndex);
  const story = stories[index];
  if (!story) return null;

  const prev = () => setIndex((i) => Math.max(0, i - 1));
  const next = () => setIndex((i) => Math.min(stories.length - 1, i + 1));

  return (
    <ControlledDialog open onClose={onClose} ariaLabel={story.ownerName + ' Instagram 스토리'} panelClassName="sm:max-w-sm">
      <DialogSheetHeader onClose={onClose} title={story.ownerName} />
      <div className={dialogBodyClassName}>
        {/* 진행 바 */}
        <div className="flex gap-1 px-2 pt-2">
          {stories.map((_, i) => (
            <div
              key={i}
              className={`h-0.5 flex-1 rounded-full ${i <= index ? "bg-white" : "bg-white/30"}`}
            />
          ))}
        </div>

        <div className="mb-2 flex items-center gap-2">
          {story.ownerImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={proxyUrl(story.ownerImageUrl)} alt="" className="h-8 w-8 rounded-full object-cover" />
          ) : null}
          <p className="text-[13px] text-[var(--ui-muted)]" suppressHydrationWarning>{relativeTime(story.takenAt, locale)}</p>
        </div>

        {/* 미디어 */}
        <div className="relative aspect-[9/16] w-full overflow-hidden bg-black">
          {story.mediaType === "video" ? (
            <video
              src={proxyUrl(story.mediaUrl)}
              poster={proxyUrl(story.thumbnailUrl)}
              autoPlay
              loop
              playsInline
              className="h-full w-full object-contain"
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={proxyUrl(story.mediaUrl)} alt="" className="h-full w-full object-contain" />
          )}

          {/* 이전/다음 */}
          {index > 0 && (
            <button
              type="button"
              onClick={prev}
              className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/40 p-2 text-white hover:bg-black/60"
            >
              <ChevronLeft className="size-5" strokeWidth={2.25} />
            </button>
          )}
          {index < stories.length - 1 && (
            <button
              type="button"
              onClick={next}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/40 p-2 text-white hover:bg-black/60"
            >
              <ChevronRight className="size-5" strokeWidth={2.25} />
            </button>
          )}
        </div>
      </div>
    </ControlledDialog>
  );
}

// ─── 스토리 버블 ─────────────────────────────────────────────────

function StoryBubble({ story, onClick }: { story: StoryItem; onClick: () => void }) {
  const isVideo = story.mediaType === "video";
  const previewUrl = proxyUrl(story.thumbnailUrl ?? story.mediaUrl);

  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col items-center gap-1.5 shrink-0"
    >
      <div className="relative h-16 w-16 rounded-full p-[2px] bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600">
        <div className="h-full w-full rounded-full overflow-hidden border-2 border-surface bg-surface-muted">
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="h-full w-full bg-surface-muted" />
          )}
        </div>
        {isVideo && (
          <span className="absolute bottom-0 right-0 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-[13px] text-white">
            ▶
          </span>
        )}
      </div>
      <span className="w-16 truncate text-center text-[13px] font-semibold">{story.ownerName}</span>
    </button>
  );
}

// ─── 게시물 카드 ─────────────────────────────────────────────────

function PostCard({
  item,
  onClick,
  profileGrid = false,
}: {
  item: PostItem;
  onClick: () => void;
  profileGrid?: boolean;
}) {
  const copyText = useCopy();
  if (profileGrid) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="group relative aspect-[3/4] overflow-hidden bg-[#efefef]"
        aria-label={copyText("{0} Instagram 게시물 열기", [item.ownerName])}
      >
        {item.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={proxyUrl(item.imageUrl)}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="grid h-full place-items-center">
            <InstagramIcon className="h-8 w-8 text-[#a8a8a8]" />
          </span>
        )}
        <span className="absolute inset-0 hidden items-center justify-center bg-black/55 text-white group-hover:flex group-focus-visible:flex">
          {item.likesCount ? (
            <span className="text-sm font-black">♥ {item.likesCount.toLocaleString()}</span>
          ) : (
            <InstagramIcon className="h-6 w-6" />
          )}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative block aspect-[3/4] w-full overflow-hidden bg-[var(--ui-surface-muted)] text-left"
      aria-label={copyText("{0} Instagram 게시물 열기", [item.ownerName])}
    >
      {/* 이미지 */}
      <div className="absolute inset-0 overflow-hidden bg-[var(--ui-surface-muted)]">
        <InstagramIcon className="absolute right-2.5 top-2.5 z-20 h-4 w-4 text-white drop-shadow" />
        {item.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={proxyUrl(item.imageUrl)}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center">
            <InstagramIcon className="h-8 w-8 text-[var(--ui-muted)]" />
          </div>
        )}
      </div>

      {/* 캡션은 이미지 위에 상시 노출하지 않고 호버·키보드 포커스 때만 보여준다. */}
      <div className="absolute inset-0 z-10 flex items-end bg-black/60 p-3 text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 sm:p-4">
        <p className="line-clamp-3 text-[12px] leading-relaxed sm:text-[13px]">
          <span className="mr-1.5 font-bold">{item.ownerName}</span>
          {item.caption}
        </p>
      </div>
    </button>
  );
}

// ─── 메인 컴포넌트 ───────────────────────────────────────────────

export function FanInstagramFeed({
  teamSlug,
  teamName,
  teamPosts,
  playerPosts,
  stories,
  players,
  variant = "full",
  pagination,
}: {
  teamSlug: string;
  teamName: string;
  teamLogoUrl?: string;
  teamInstagramUrl?: string | null;
  teamPosts: TeamSocialPost[];
  playerPosts: PlayerSocialPost[];
  stories: InstagramStory[];
  players: Player[];
  variant?: "preview" | "full";
  pagination?: MediaPagination;
}) {
  const copyText = useCopy();
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [embedPostIndex, setEmbedPostIndex] = useState<number | null>(null);
  const [localActiveKey, setActiveKey] = useState("all");
  const activeKey = pagination?.owner ?? localActiveKey;
  const gridColumns = useGridColumns();
  const pageSize = variant === "preview" ? PREVIEW_LIMIT : gridColumns;
  const [visibleCount, setVisibleCount] = useState(
    variant === "preview" ? PREVIEW_LIMIT : MOBILE_GRID_COLUMNS,
  );
  const isTabPending = Boolean(pagination?.loading);
  const isBatchLoading = Boolean(pagination?.loading);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const playersById = useMemo(
    () => new Map(players.map((p) => [p.id, p])),
    [players],
  );

  // 게시물 통합 정렬 — 무한스크롤 effect 의존성으로 쓰이므로 참조를 안정화한다.
  const posts: PostItem[] = useMemo(
    () =>
      [
        ...teamPosts.map((p) => ({
          id: `team-${p.id}`,
          ownerType: "team" as const,
          ownerName: teamName,
          caption: p.content || p.title,
          imageUrl: p.thumbnailUrl,
          sourceUrl: p.sourceUrl,
          postedAt: p.publishedAt,
          likesCount: undefined,
        })),
        ...playerPosts.map((p) => ({
          id: `player-${p.id}`,
          ownerType: "player" as const,
          ownerName: playersById.get(p.playerId)?.name ?? "선수",
          caption: p.caption,
          imageUrl: p.imageUrl,
          sourceUrl: p.sourceUrl,
          postedAt: p.postedAt,
          likesCount: p.likesCount,
        })),
      ].sort((a, b) => {
        const ta = a.postedAt ? new Date(a.postedAt).getTime() : 0;
        const tb = b.postedAt ? new Date(b.postedAt).getTime() : 0;
        return tb - ta;
      }),
    [teamPosts, playerPosts, playersById, teamName],
  );

  // 스토리에 ownerName 붙이기
  const storyItems: StoryItem[] = stories.map((s) => ({
    ...s,
    ownerName:
      s.ownerType === "team"
        ? teamName
        : (playersById.get(s.ownerId)?.name ?? "선수"),
  }));

  // 탭 필터링 (전체 / 구단 / 선수 개개인) — 전체 보기에서만 노출
  const tabs = pagination?.tabs ?? buildOwnerTabs(posts, teamName);

  const filteredPosts = useMemo(
    () =>
      activeKey === "all" ? posts : posts.filter((p) => p.ownerName === activeKey),
    [posts, activeKey],
  );
  const filteredStories =
    activeKey === "all" ? storyItems : storyItems.filter((s) => s.ownerName === activeKey);

  const hasStories = filteredStories.length > 0;
  const hasPosts = filteredPosts.length > 0;
  const alignedVisibleCount =
    variant === "full"
      ? Math.ceil(visibleCount / pageSize) * pageSize
      : visibleCount;
  const visiblePosts = filteredPosts.slice(0, alignedVisibleCount);

  // 선택은 즉시 바꾸고 이미지는 각 자리에서 불러온다.
  const handleTabChange = (key: string) => {
    if (key === activeKey) return;
    if (pagination) { pagination.select(key); setVisibleCount(pageSize); return; }

    const nextPosts = key === "all" ? posts : posts.filter((post) => post.ownerName === key);
    setActiveKey(key);
    setVisibleCount(pageSize);

    void preloadPostImages(nextPosts.slice(0, pageSize));
  };

  useEffect(() => {
    if (variant !== "full" || (alignedVisibleCount >= filteredPosts.length && !pagination?.hasMore)) return;

    if (pagination?.loading || pagination?.error) return;
    const target = sentinelRef.current;
    if (!target) return;

    // loading: 같은 화면에서 옵저버가 연속 발화해도 한 번만 불러온다.
    let loading = false;

    const loadNextBatch = () => {
      if (loading) return;
      loading = true;
      if (alignedVisibleCount >= filteredPosts.length && pagination?.hasMore) { void pagination.loadMore(); return; }

      const nextCount = Math.min(filteredPosts.length, alignedVisibleCount + pageSize);
      void preloadPostImages(filteredPosts.slice(alignedVisibleCount, nextCount));

      setVisibleCount(nextCount);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        void loadNextBatch();
      },
      { rootMargin: "120px 0px" },
    );

    observer.observe(target);
    return () => {
      observer.disconnect();
    };
  }, [alignedVisibleCount, filteredPosts, pageSize, variant, pagination]);

  return (
    <section className={variant === "full" ? "" : "fan-card rounded-3xl"}>
      {/* 프리뷰 헤더 (전체 보기에서는 페이지가 헤더를 가진다) */}
      {variant === "preview" ? (
        <div className="flex items-center justify-between gap-4 p-5 md:px-6">
          <div className="flex items-center gap-2">
            <InstagramIcon className="h-5 w-5 text-accent" />
            <h2 className="text-xl font-bold tracking-[-0.01em]">{copyText("인스타그램")}</h2>
            {hasStories && (
              <span className="rounded-full bg-accent/10 px-2 py-0.5 text-[13px] font-bold text-accent">
                {copyText("스토리")} {storyItems.length}
              </span>
            )}
          </div>
          <Link
            href={`/fan/${teamSlug}/instagram`}
            className="rounded-full border border-[#dfe3ea] px-4 py-2 text-sm font-bold text-[#475467] transition hover:border-accent hover:text-accent"
          >
            {copyText("전체 보기 →")}
          </Link>
        </div>
      ) : null}

      {/* 탭 필터 (전체 / 구단 / 선수 개개인) */}
      {variant === "full" ? (
        <FanFeedTabs
          tabs={tabs}
          activeKey={activeKey}
          onChange={handleTabChange}
          isPending={isTabPending}
        />
      ) : null}

      {/* 스토리 버블 */}
      {hasStories && (
        <div className={variant === "full" ? "mb-8" : "border-t border-[#eceef2] px-5 py-4 md:px-6"}>
          <p className="mb-3 text-[13px] font-bold text-muted uppercase tracking-wide">{copyText("스토리")}</p>
          <div className="flex flex-wrap gap-3 sm:gap-4">
            {filteredStories.map((story, i) => (
              <StoryBubble
                key={story.id}
                story={story}
                onClick={() => setViewerIndex(i)}
              />
            ))}
          </div>
        </div>
      )}

      {/* 게시물 그리드 */}
      <div
        aria-busy={isTabPending || isBatchLoading}
        className={variant === "full" ? "" : `border-t border-[#eceef2] p-5 md:p-6 ${hasStories ? "border-t" : ""}`}
      >
        {pagination?.loading && !hasPosts ? <div className="h-64 animate-pulse bg-[var(--ui-surface-muted)]" role="status" aria-label={copyText("게시물 불러오는 중")} /> : pagination?.error && !hasPosts ? null : hasPosts ? (
          <>
            {variant === "preview" ? (
              <p className="mb-3 text-[13px] font-bold text-muted uppercase tracking-wide">{copyText("게시물")}</p>
            ) : null}
            <div
              className={
                variant === "full"
                  ? "grid grid-cols-3 gap-px bg-black lg:grid-cols-5"
                  : "grid grid-cols-2 gap-3 sm:grid-cols-4"
              }
            >
              {visiblePosts.map((item, index) => (
                <PostCard
                  key={item.id}
                  item={item}
                  onClick={() => setEmbedPostIndex(index)}
                />
              ))}
            </div>
            {variant === "full" && (filteredPosts.length > alignedVisibleCount || pagination?.hasMore) ? (
              <div
                ref={sentinelRef}
                data-testid="instagram-infinite-sentinel"
                className="grid h-24 place-items-center"
              >
                {isBatchLoading ? (
                  <span className="h-7 w-7 animate-spin rounded-full border-2 border-[#dbdbdb] border-t-[#262626]" />
                ) : (
                  <span className="sr-only">{copyText("다음 게시물 준비")}</span>
                )}
              </div>
            ) : variant === "full" && filteredPosts.length > pageSize ? (
              <p className="py-8 text-center text-[13px] text-[#8e8e8e]">{copyText("모든 게시물을 확인했습니다.")}</p>
            ) : null}
          </>
        ) : !hasStories ? (
          <p className="py-16 text-center text-sm text-muted">{copyText("아직 새 게시물이 없습니다.")}</p>
        ) : null}
      </div>

      {pagination?.error ? <button type="button" onClick={pagination.loadMore} className="min-h-11 text-sm font-medium text-[var(--ui-text)]"><Copy source={pagination.error} /></button> : null}
      {/* 스토리 뷰어 모달 */}
      {viewerIndex !== null && (
        <StoryViewer
          stories={filteredStories}
          startIndex={viewerIndex}
          onClose={() => setViewerIndex(null)}
        />
      )}

      {/* 게시물 임베드 모달 */}
      {embedPostIndex !== null && (
        <InstagramPostModal
          items={filteredPosts}
          startIndex={embedPostIndex}
          onClose={() => setEmbedPostIndex(null)}
          hasMore={pagination?.hasMore}
          onLoadMore={pagination?.loadMore}
          loadingMore={pagination?.loading}
        />
      )}
    </section>
  );
}

export function PagedFanInstagramFeed({ initialPage, tabs, ...props }: Omit<React.ComponentProps<typeof FanInstagramFeed>, "teamPosts" | "playerPosts" | "pagination"> & { initialPage: MediaPage; tabs: MediaTab[] }) {
  const { page, pagination } = useMediaPages(props.teamSlug, "instagram", initialPage, tabs);
  return <FanInstagramFeed {...props} teamPosts={page.teamPosts} playerPosts={page.playerPosts} pagination={pagination} />;
}
