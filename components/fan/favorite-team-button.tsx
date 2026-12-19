"use client";

import { useCopy } from "@/components/i18n";
import { Star } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { setFavoriteTeamAction } from "@/app/fan/[teamSlug]/actions";
import { FanHeaderTooltip, fanHeaderIconButtonClass } from "@/components/fan/fan-header-control-styles";
import { useToast } from "@/components/ui/toast";
import { favoriteTeamConfirmationMessage } from "@/lib/fan/favorite-team-cooldown";

export function FavoriteTeamButton({
  teamId,
  teamSlug,
  teamName,
  initialFavorite,
  className = fanHeaderIconButtonClass,
}: {
  teamId: string;
  teamSlug: string;
  teamName: string;
  initialFavorite: boolean;
  className?: string;
}) {
  const copyText = useCopy();
  const [favorite, setFavorite] = useState(initialFavorite);
  const [serverFavorite, setServerFavorite] = useState(initialFavorite);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const { showToast } = useToast();

  if (serverFavorite !== initialFavorite) {
    setServerFavorite(initialFavorite);
    setFavorite(initialFavorite);
  }

  function toggleFavorite() {
    const nextFavorite = !favorite;
    if (!window.confirm(copyText(favoriteTeamConfirmationMessage("{team}", nextFavorite)).replace("{team}", copyText(teamName)))) return;
    setFavorite(nextFavorite);
    startTransition(async () => {
      const result = await setFavoriteTeamAction(teamId, teamSlug, nextFavorite);
      if (!result.ok) {
        setFavorite(!nextFavorite);
        showToast({ title: result.error ?? "잠시 뒤 다시 시도해 주세요.", tone: "error" });
        return;
      }
      setFavorite(result.favorite);
      showToast({
        title: result.favorite ? copyText("{0}, 내 최애팀", [teamName]) : "최애팀 설정 해제",
        description: result.favorite
          ? "자동으로 팔로우했습니다. 7일 후 다시 변경할 수 있습니다."
          : "7일 후 다른 최애팀을 선택할 수 있습니다.",
        tone: "success",
      });
      router.refresh();
    });
  }

  return (
    <button type="button" onClick={toggleFavorite} disabled={pending} aria-pressed={favorite} aria-label={favorite ? copyText("{0} 최애팀 해제", [teamName]) : copyText("{0} 최애팀 설정", [teamName])} className={className} style={favorite ? { color: "var(--team-accent-text)" } : undefined}>
      <Star size={17} fill={favorite ? "currentColor" : "none"} strokeWidth={2.3} aria-hidden="true" />
      <FanHeaderTooltip>{favorite ? copyText("최애팀 해제") : copyText("최애팀 설정")}</FanHeaderTooltip>
    </button>
  );
}
