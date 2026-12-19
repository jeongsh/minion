import { localizedMetadata } from "@/i18n/server";
import { Copy } from "@/components/i18n";
import { after } from "next/server";
import { getCurrentIpKey } from "@/lib/community/guest-identity";
import { hasAdPostContent } from "@/lib/ads-policy";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { PostView } from "@/components/community/post-view";
import { CommunityContentLayout } from "@/components/community/community-content-layout";
import { isCurrentUserAdmin } from "@/lib/auth/admin";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getExistingGuestKey } from "@/lib/community/guest-identity";
import {
  getCommentReactionStates,
  getPostReactionState,
} from "@/lib/community/actions";
import {
  getPostById,
  recordPostView,
  getPostCommentThread,
} from "@/lib/data/community";
import { getUserMiniconPacks } from "@/lib/data/minicons";
import { getTeamById } from "@/lib/data/lck";

// 사용자 생성 게시글이라 검색 색인 대상에서 제외한다.
const metadata: Metadata = { title: "게시글", robots: { index: false } };

export function generateMetadata() {
  return localizedMetadata(metadata);
}

export default async function HubPostDetailPage({
  params,
}: {
  params: Promise<{ postId: string }>;
}) {
  const { postId } = await params;
  // 예전에 발송된 알림의 허브 주소도 원래 팀 게시글로 연결한다.
  const existingPost = await getPostById(postId);
  if (!existingPost) notFound();
  if (existingPost.siteScope === "team" && existingPost.teamId) {
    const team = await getTeamById(existingPost.teamId);
    if (team) redirect(`/fan/${team.fanSiteHost || team.slug}/community/post/${postId}`);
  }
  if (existingPost.siteScope !== "hub") notFound();

  const [post, thread, user] = await Promise.all([
    getPostById(postId),
    getPostCommentThread(postId),
    getCurrentUser(),
  ]);
  if (!post || post.siteScope !== "hub") notFound();
  const { comments, deletedCommentIds } = thread;

  const viewerIpKey = await getCurrentIpKey().catch(() => null);
  after(() => recordPostView(postId, viewerIpKey));

  const [reaction, commentReactions, canSetNotice, currentGuestKey, miniconPacks] = await Promise.all([
    getPostReactionState(postId),
    getCommentReactionStates(comments.map((c) => c.id)),
    isCurrentUserAdmin(),
    getExistingGuestKey(),
    getUserMiniconPacks(user?.id),
  ]);

  return (
    <main className="subpage min-h-screen">
      <div className="layout-wide flex flex-col gap-0 py-0 sm:gap-5 sm:py-8">
        <h1 className="sr-only"><Copy source={"게시글"} /></h1>
        <CommunityContentLayout adsEnabled={!post.blindedAt && !post.deletedAt && hasAdPostContent(post.content)} currentPostId={post.id}>
          <PostView
            post={post}
            comments={comments}
            deletedCommentIds={deletedCommentIds}
            reaction={reaction}
            commentReactions={commentReactions}
            scope="hub"
            canManage={post.authorId === user?.id}
            canSetNotice={canSetNotice}
            viewerId={user?.id}
            currentGuestKey={currentGuestKey}
            miniconPacks={miniconPacks}
          />
        </CommunityContentLayout>
      </div>
    </main>
  );
}
