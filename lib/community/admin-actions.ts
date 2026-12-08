"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/auth/admin";
import type { BoardScope } from "@/lib/community/boards";
import { revalidateCommunityHome } from "@/lib/community/revalidate";
import { getPostById } from "@/lib/data/community";
import { setPostNotice } from "@/lib/data/community-admin";

function postPath(scope: BoardScope, teamSlug: string | undefined, postId: string): string {
  return scope === "team" && teamSlug
    ? `/fan/${teamSlug}/community/post/${postId}`
    : `/community/post/${postId}`;
}

export async function setPostNoticeInlineAction({ postId, scope, teamSlug, noticeScope }: {
  postId: string;
  scope: BoardScope;
  teamSlug?: string;
  noticeScope: "board" | "global" | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  await requireAdmin();

  if (noticeScope !== null && noticeScope !== "board" && noticeScope !== "global") {
    return { ok: false, error: "공지 범위를 확인해 주세요." };
  }
  try {
    const post = await getPostById(postId);
    if (!post || post.siteScope !== scope) return { ok: false, error: "게시글을 찾을 수 없습니다." };

    const isGlobalNotice = noticeScope === "global";
    await setPostNotice(postId, noticeScope !== null, isGlobalNotice);
    revalidateCommunityHome({ scope, teamSlug, isGlobalNotice: isGlobalNotice || post.isGlobalNotice });
    revalidatePath(postPath(scope, teamSlug, postId));
    return { ok: true };
  } catch (error) {
    console.error("[community] 공지 저장 실패", error);
    return { ok: false, error: "공지를 저장하지 못했습니다. 다시 시도해 주세요." };
  }
}
