import { useCopy } from "@/components/use-copy";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import { championImage, championLabel } from "@/lib/champions";
import { spellImageUrlById, type GameSpell } from "@/lib/spells";
import type { Champion, PlayerPosition } from "@/lib/types";
import { resolveRunePairUrls, type RuneCatalog } from "@/lib/runes";

const EMPTY_RUNE_CATALOG: RuneCatalog = { keystones: [], trees: [] };

function RuneIcon({ src, size, isTree = false }: { src: string; size: "sm" | "md"; isTree?: boolean }) {
  const className = size === "sm" ? "h-5 w-5" : "h-6 w-6";
  const imageSize = size === "sm" ? "20px" : "24px";

  return (
    <span
      className={`relative block shrink-0 overflow-hidden rounded-full bg-[#0d1117] ${className} ${
        isTree ? "" : "border border-white/10"
      }`}
    >
      {src ? <Image src={src} alt="" fill sizes={imageSize} unoptimized className={`object-contain ${isTree ? "scale-[0.72]" : ""}`} /> : null}
    </span>
  );
}

function SpellIcon({ src, size }: { src: string; size: "sm" | "md" }) {
  const className = size === "sm" ? "h-5 w-5" : "h-6 w-6";

  return (
    <span className={`relative block shrink-0 overflow-hidden rounded-sm border border-border/60 bg-surface-muted ${className}`}>
      {src ? <Image src={src} alt="" fill sizes={size === "sm" ? "20px" : "24px"} className="object-cover" /> : null}
    </span>
  );
}

export function PlayerLoadout({
  champion,
  spellIds,
  runeIds,
  spells,
  version,
  runeCatalog = EMPTY_RUNE_CATALOG,
  runeImageUrls,
  primaryLabel,
  secondaryLabel,
  badge,
  size = "md",
  className = "",
  showSpellsAndRunes = true,
}: {
  champion?: Champion;
  spellIds: Array<number | null | undefined>;
  runeIds: Array<number | null | undefined>;
  spells: GameSpell[];
  version: string;
  runeCatalog?: RuneCatalog;
  runeImageUrls?: [string, string];
  primaryLabel?: ReactNode;
  secondaryLabel?: ReactNode;
  badge?: ReactNode;
  size?: "sm" | "md";
  className?: string;
  showSpellsAndRunes?: boolean;
  position?: PlayerPosition;
}) {
  const copyText = useCopy();
  const image = championImage(champion);
  const championSize = size === "sm" ? "h-10 w-10" : "h-12 w-12";
  const championImageSize = size === "sm" ? "40px" : "48px";
  const spell0Url = spellImageUrlById(spells, spellIds[0], version);
  const spell1Url = spellImageUrlById(spells, spellIds[1], version);
  const resolvedRunePair = resolveRunePairUrls(runeIds, runeCatalog);
  const resolvedRuneUrls = runeImageUrls ?? [resolvedRunePair.keystoneUrl, resolvedRunePair.treeUrl];

  return (
    <div className={`flex min-w-0 items-center gap-2 ${className}`}>
      <span className="flex shrink-0 items-center gap-1">
        <span className={`relative block shrink-0 overflow-hidden rounded-md border border-border bg-surface-muted ${championSize}`}>
          {image && champion?.slug ? (
            <Link href={`/champions/${champion.slug}`} className="absolute inset-0 z-10" aria-label={copyText("{0} 챔피언 통계", [copyText("champion:" + championLabel(champion))])}>
              <Image src={image} alt={copyText("champion:" + (championLabel(champion)))} fill sizes={championImageSize} className="object-cover" />
            </Link>
          ) : image ? <Image src={image} alt={copyText("champion:" + (championLabel(champion)))} fill sizes={championImageSize} className="object-cover" /> : null}
          {badge ? <span className="pointer-events-none absolute bottom-0 right-0 z-20 rounded-tl bg-background/90 px-0.5 text-xs font-medium leading-4">{badge}</span> : null}
        </span>

        {showSpellsAndRunes ? (
          <span className="flex shrink-0 items-center gap-0">
            <span className="flex flex-col gap-0">
              <SpellIcon src={spell0Url} size={size} />
              <SpellIcon src={spell1Url} size={size} />
            </span>
            <span className="flex flex-col gap-0">
              <RuneIcon src={resolvedRuneUrls[0]} size={size} />
              <RuneIcon src={resolvedRuneUrls[1]} size={size} isTree />
            </span>
          </span>
        ) : null}
      </span>

      {primaryLabel != null || secondaryLabel != null ? (
        <span className="min-w-0">
          {primaryLabel != null ? <span className="block truncate text-sm font-medium">{primaryLabel}</span> : null}
          {secondaryLabel != null ? <span className="block truncate text-[13px] font-normal text-muted">{secondaryLabel}</span> : null}
        </span>
      ) : null}
    </div>
  );
}
