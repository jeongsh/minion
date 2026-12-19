"use client";

import { useCopy } from "@/components/i18n";
import { Play } from "lucide-react";
import { useState } from "react";

import type { MatchVod } from "@/lib/types";
import { youtubeThumbnailUrl, youtubeVideoIdFromUrl } from "@/lib/youtube";

function vodThumbnailUrl(vod: MatchVod) {
  const videoId = youtubeVideoIdFromUrl(vod.url);
  return vod.thumbnailUrl || (videoId ? youtubeThumbnailUrl(videoId) : null);
}

function providerLabel(provider: string | null) {
  if (provider === "afreecatv") return "SOOP";
  if (provider === "youtube") return "YouTube";
  return "다시보기";
}

function SetThumbnail({ vod }: { vod: MatchVod }) {
  const thumbnailUrl = vodThumbnailUrl(vod);
  return (
    <div className="relative aspect-video overflow-hidden rounded-lg bg-black">
      {thumbnailUrl ? (
        // 외부 CDN 이미지라 next/image 대신 img 를 쓴다.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={thumbnailUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <span className="grid h-full place-items-center text-white/70">
          <Play className="h-5 w-5" />
        </span>
      )}
    </div>
  );
}

export function SetVodPlayer({ vods, matchName }: { vods: MatchVod[]; matchName: string }) {
  const copyText = useCopy();
  const [activeSet, setActiveSet] = useState(vods[0]?.setNumber ?? 1);
  const active = vods.find((vod) => vod.setNumber === activeSet) ?? vods[0];

  if (!active) return null;
  const thumbnailUrl = vodThumbnailUrl(active);

  return (
    <div className="grid gap-5 min-[1200px]:grid-cols-[minmax(0,1fr)_320px] min-[1200px]:items-start">
      <div className="min-w-0">
        <div className="aspect-video overflow-hidden rounded-xl bg-black">
          {active.embedUrl ? (
            <iframe
              key={active.embedUrl}
              src={active.embedUrl}
              title={copyText("{0} {1}세트 다시보기", [matchName, active.setNumber])}
              className="h-full w-full border-0"
              allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          ) : (
            // 내부 재생이 불가능한 제공처는 썸네일을 눌러 새 창으로 보낸다.
            <a href={active.url} target="_blank" rel="noreferrer noopener" aria-label={copyText("{0} {1}세트 원본 영상 열기", [matchName, active.setNumber])} className="relative block h-full w-full">
              {thumbnailUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={thumbnailUrl} alt="" className="h-full w-full object-cover" />
              ) : null}
              <span className="absolute inset-0 grid place-items-center text-white">
                <Play className="h-14 w-14 fill-white" />
              </span>
            </a>
          )}
        </div>
        <p className="mt-2.5 text-base font-bold">{copyText("{0}세트", [active.setNumber])}</p>
      </div>

      <aside className="flex min-w-0 flex-col">
        <h3 className="mb-3 text-[15px] font-bold">{copyText("세트별 다시보기")}</h3>
        <div className="grid gap-2.5 min-[1200px]:max-h-[520px] min-[1200px]:overflow-y-auto min-[1200px]:pr-1">
          {vods.map((vod) => {
            const selected = vod.setNumber === active.setNumber;

            return (
              <button
                key={vod.setNumber}
                type="button"
                onClick={() => setActiveSet(vod.setNumber)}
                aria-pressed={selected}
                className={`group grid grid-cols-[140px_minmax(0,1fr)] gap-2.5 rounded-lg p-1 text-left transition-colors ${
                  selected ? "bg-surface-muted" : "hover:bg-surface-muted"
                }`}
              >
                <SetThumbnail vod={vod} />
                <div className="min-w-0 self-center">
                  <p className={`text-[15px] font-bold leading-5 ${selected ? "text-accent" : "group-hover:text-accent"}`}>
                    {copyText("{0}세트", [vod.setNumber])}
                  </p>
                  <p className="mt-1 truncate text-[13px] text-muted">{providerLabel(vod.provider)}</p>
                </div>
              </button>
            );
          })}
        </div>
      </aside>
    </div>
  );
}
