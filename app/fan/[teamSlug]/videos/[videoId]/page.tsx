import { localizedMetadata } from "@/i18n/server";
import { Copy } from "@/components/i18n";
import { createCopy, useCopy } from "@/components/use-copy";
import { useLocale } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { getFanVideoByRouteId } from "@/lib/data/lck";
import { Play } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { FanVideoActions } from "@/components/fan/fan-video-actions";
import { PageHeader } from "@/components/ui/page-header";
import {
  getFanVideoFeed,
  getPlayers,
  getTeamByFanSiteHost,
  getTeamBySlug,
} from "@/lib/data/lck";
import {
  buildFanVideoItems,
  fanVideoDateLabel,
  fanVideoMetaLabel,
  type FanVideoItem,
} from "@/lib/fan-video-items";

export const dynamic = "force-dynamic";

const metadata: Metadata = { title: "영상", robots: { index: false } };

export function generateMetadata() {
  return localizedMetadata(metadata);
}

function RelatedVideo({ teamSlug, video }: { teamSlug: string; video: FanVideoItem }) {
  const locale = useLocale();
  const copyText = useCopy();
  return (
    <Link
      href={`/fan/${teamSlug}/videos/${encodeURIComponent(video.routeId)}`}
      className="group grid grid-cols-[168px_minmax(0,1fr)] gap-2"
    >
      <div className="relative aspect-video overflow-hidden rounded-lg bg-black">
        {video.thumbnailUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={video.thumbnailUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="grid h-full place-items-center text-white/70"><Play className="h-5 w-5" /></span>
        )}
      </div>
      <div className="min-w-0">
        <h3 className="line-clamp-2 text-[15px] font-semibold leading-5 text-[#0f0f0f] group-hover:text-accent">{video.title}</h3>
        <p className="mt-1 truncate text-[13px] text-[#606060]">{video.ownerName}</p>
        <p className="mt-0.5 line-clamp-1 text-[13px] text-[#606060]">{fanVideoMetaLabel(video, locale, copyText)}</p>
      </div>
    </Link>
  );
}

export default async function FanVideoDetailPage({
  params,
}: {
  params: Promise<{ teamSlug: string; videoId: string }>;
}) {
  const { teamSlug, videoId } = await params;
  const locale = await getLocale();
  const copyText = createCopy(await getTranslations());
  const team = (await getTeamByFanSiteHost(teamSlug)) ?? (await getTeamBySlug(teamSlug));
  if (!team) notFound();

  const players = (await getPlayers()).filter((player) => player.teamId === team.id);
  const playerIds = players.map(player => player.id);
  const [feed, currentFeed] = await Promise.all([
    getFanVideoFeed(team.id, playerIds, 17),
    getFanVideoByRouteId(team.id, playerIds, videoId),
  ]);
  const videos = buildFanVideoItems({
    team,
    players,
    teamVideos: feed.teamVideos,
    playerVideos: feed.playerVideos,
  });
  const video = buildFanVideoItems({ team, players, ...currentFeed }).find(item => item.routeId === videoId || item.id === videoId);
  if (!video) notFound();

  const embedUrl = video.embedUrl ?? (video.youtubeVideoId ? `https://www.youtube.com/embed/${video.youtubeVideoId}` : undefined);
  const ownerFeed = video.ownerType === "team" ? await getFanVideoFeed(team.id, [], 17) : await getFanVideoFeed(team.id, playerIds, 17, { team: 0, player: 0 }, players.find(player => player.name === video.ownerName)?.id);
  const ownerVideos = buildFanVideoItems({ team, players, ...ownerFeed });
  const related = [...new Map([...ownerVideos, ...videos].map(item => [item.id, item])).values()]
    .filter((item) => item.id !== video.id)
    .sort((first, second) => Number(second.ownerName === video.ownerName) - Number(first.ownerName === video.ownerName))
    .slice(0, 16);

  return (
    <main className="fan-page-container grid gap-7 py-6 min-[1200px]:grid-cols-[minmax(0,1fr)_360px] min-[1200px]:items-start">
      <PageHeader
        title={video.title}
        preserveTitle
        titleRole="video-title"
        breadcrumbs={[
          { label: team.shortName, href: `/fan/${teamSlug}` },
          { label: "영상", href: `/fan/${teamSlug}/videos` },
          { label: video.title },
        ]}
        className="min-[1200px]:col-span-2"
      />
      <article className="min-w-0">
        <div className="aspect-video overflow-hidden rounded-xl bg-black shadow-sm">
          {embedUrl ? (
            <iframe
              src={embedUrl}
              title={video.title}
              className="h-full w-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          ) : (
            <Link href={video.videoUrl} target="_blank" rel="noopener noreferrer" className="relative block h-full w-full">
              {video.thumbnailUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={video.thumbnailUrl} alt="" className="h-full w-full object-contain" />
              ) : null}
              <span className="absolute inset-0 grid place-items-center text-white"><Play className="h-14 w-14 fill-white" /></span>
            </Link>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-4 border-b border-[#e5e5e5] pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#f2f2f2] text-[13px] font-black text-[#606060]">
              {video.ownerImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={video.ownerImageUrl} alt="" className="h-full w-full object-contain" />
              ) : video.ownerName.slice(0, 2)}
            </span>
            <div className="min-w-0">
              {video.ownerUrl ? (
                <Link href={video.ownerUrl} target="_blank" rel="noopener noreferrer" className="truncate text-base font-semibold text-[#0f0f0f] hover:text-accent">
                  {video.ownerName}
                </Link>
              ) : (
                <p className="truncate text-base font-semibold text-[#0f0f0f]">{video.ownerName}</p>
              )}
              <p className="text-[13px] text-[#606060]">{video.ownerType === "team" ? <Copy source={"공식 구단 채널"} /> : <Copy source={"선수 채널"} />}</p>
            </div>
          </div>
          <FanVideoActions videoUrl={video.videoUrl} />
        </div>

        <section className="mt-4 rounded-xl bg-[var(--ui-surface-muted)] p-4 text-sm text-[var(--ui-ink)]">
          <p className="font-semibold">{fanVideoMetaLabel(video, locale, copyText)}</p>
          <p className="mt-2 leading-6 text-[#3f3f3f]">
            {copyText("{0} 채널의 {1} 게시 영상입니다. 영상 설명과 댓글은 YouTube 원문에서 확인할 수 있습니다.", [video.ownerName, copyText(fanVideoDateLabel(video.publishedAt, locale))])}
          </p>
        </section>
      </article>

      <aside className="flex min-w-0 flex-col min-[1200px]:sticky min-[1200px]:top-32">
        <div className="mb-4 flex shrink-0 items-center justify-between">
          <h2 className="home-section-title text-[length:var(--ui-title-size)] text-[#0f0f0f]"><Copy source={"관련 영상"} /></h2>
          <Link href={`/fan/${team.fanSiteHost}/videos`} className="text-[13px] font-semibold text-[#606060] hover:text-accent"><Copy source={"전체 보기"} /></Link>
        </div>
        <div className="grid gap-3 min-[1200px]:max-h-[calc(100vh-12rem)] min-[1200px]:overflow-y-auto min-[1200px]:pr-1">
          {related.map((item) => <RelatedVideo key={item.id} teamSlug={team.fanSiteHost} video={item} />)}
        </div>
      </aside>
    </main>
  );
}
