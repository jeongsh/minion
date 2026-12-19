import { createCopy } from "@/components/use-copy";
import { getTranslations } from "next-intl/server";
import { Copy } from "@/components/i18n";
import { Eye, ArrowLeft } from "lucide-react";
import Link from "next/link";

import { BlindedContent } from "@/components/community/blinded-content";
import { AuthorMenu } from "@/components/community/author-menu";
import { CommentForm } from "@/components/community/comment-form";
import { CommentList } from "@/components/community/comment-list";
import { CommentCount, CommentStateProvider } from "@/components/community/comment-state";
import { PostContentViewer } from "@/components/community/editor/post-content-viewer";
import { RelativeDate } from "@/components/community/relative-date";
import { PostOwnerActions } from "@/components/community/post-owner-actions";
import { PostMobileActions } from "@/components/community/post-mobile-actions";
import { PostNoticeAction } from "@/components/community/post-notice-action";
import { ReactionButtons } from "@/components/community/reaction-buttons";
import { ReportButton } from "@/components/community/report-button";
import { ShareButton } from "@/components/ui/share-button";
import type { BoardScope } from "@/lib/community/boards";
import { blindDescription, blindLabel } from "@/lib/community/moderation-labels";
import type { CommunityCommentItem, CommunityPostDetail, ReactionState } from "@/lib/community/types";
import type { MiniconPack } from "@/lib/minicons/types";
import { canManageStudioContent } from "@/lib/community/ai-studio-management";

export async function PostView({
  post,
  comments,
  deletedCommentIds,
  reaction,
  commentReactions,
  scope,
  teamSlug,
  canManage = false,
  canSetNotice = false,
  viewerId,
  currentGuestKey,
  miniconPacks = [],
}: {
  post: CommunityPostDetail;
  comments: CommunityCommentItem[];
  deletedCommentIds?: string[];
  reaction: ReactionState;
  commentReactions: Record<string, ReactionState>;
  scope: BoardScope;
  teamSlug?: string;
  canManage?: boolean;
  canSetNotice?: boolean;
  viewerId?: string | null;
  currentGuestKey?: string | null;
  miniconPacks?: MiniconPack[];
}) {
  const copyText = createCopy(await getTranslations());
  canManage = canManage || await canManageStudioContent(post);
  const managedAiCommentIds = (await Promise.all(comments.map(async comment => await canManageStudioContent(comment) ? comment.id : null))).filter((id): id is string => id !== null);
  const boardHref = scope === "team" && teamSlug ? `/fan/${teamSlug}/community` : "/community";
  const blinded = Boolean(post.blindedAt);
  const isGuestOwner = Boolean(post.guestKey && post.guestKey === currentGuestKey);

  return (
    <CommentStateProvider comments={comments} count={post.commentCount} postId={post.id}>
    <article className={`${scope === "team" ? "w-full" : "content-reading"} community-post-modal mobile-full-bleed pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:mx-auto md:pb-0`}>
      <PostMobileActions
        postId={post.id}
        scope={scope}
        teamSlug={teamSlug}
        isNotice={post.isNotice}
        isGlobalNotice={post.isGlobalNotice}
        canSetNotice={canSetNotice}
        canManage={canManage || isGuestOwner}
        guest={isGuestOwner && !canManage}
      />
      <section className="mobile-surface-section overflow-hidden rounded-[var(--ui-card-radius)] border border-[var(--ui-border)] bg-transparent">
        <header className="px-[14px] pb-5 pt-4 md:px-8 md:pb-6 md:pt-8">
          <div className="hidden items-center justify-between gap-4 md:flex">
            <Link href={boardHref} className="hidden items-center gap-1 text-sm font-normal text-[var(--tp)] hover:opacity-70 md:inline-flex"><ArrowLeft size={16} strokeWidth={2} /><Copy source={"목록으로"} /></Link>
            <div className="flex flex-wrap items-center justify-end gap-2">
              {canSetNotice ? <PostNoticeAction postId={post.id} scope={scope} teamSlug={teamSlug} isNotice={post.isNotice} isGlobalNotice={post.isGlobalNotice} /> : null}
              {canManage ? <PostOwnerActions postId={post.id} scope={scope} teamSlug={teamSlug} /> : isGuestOwner ? <PostOwnerActions postId={post.id} scope={scope} teamSlug={teamSlug} guest /> : null}
            </div>
          </div>
          <h1 className={`text-xl leading-[1.45] md:mt-2 md:leading-[1.35] ${blinded ? "font-medium text-[var(--ui-muted)]" : "font-bold text-[var(--ui-ink)]"}`}>
            {blinded ? copyText(blindLabel(post.blindedSource, "post")) : post.title}
          </h1>

          <div className="mt-3 flex items-center">
            <AuthorMenu
              authorId={post.authorId}
              authorName={post.authorName}
              authorImageUrl={post.authorImageUrl}
              authorTier={post.authorTier}
              authorTeam={post.authorTeam}
              guestKey={post.guestKey}
              viewerId={viewerId}
              variant="detail"
              evidencePostId={post.id}
              scope={scope}
              teamSlug={teamSlug}
              detailMeta={(
                <span className="inline-flex items-center gap-1.5">
                  <span><RelativeDate value={post.createdAt} /></span>
                  <span aria-hidden>·</span>
                  <span className="inline-flex items-center gap-1"><Eye size={13} strokeWidth={1.8} />{post.viewCount.toLocaleString("ko-KR")}</span>
                </span>
              )}
            />
          </div>
        </header>

        <div className="mx-[14px] border-t border-[var(--ui-border)] md:mx-8" />

        <div className="community-prose community-post-body min-h-[180px] px-[14px] py-6 text-sm leading-[1.75] text-[var(--ui-text)] md:min-h-[220px] md:px-8 md:py-9 md:text-base md:leading-7">
          {blinded ? (
            <BlindedContent
              label={blindLabel(post.blindedSource, "post")}
              description={blindDescription(post.blindedSource)}
              source={post.blindedSource}
            >
              <h2 className="mb-4 text-lg font-bold text-[var(--ui-ink)] md:text-xl">{post.title}</h2>
              <PostContentViewer content={post.content} />
            </BlindedContent>
          ) : (
            <PostContentViewer content={post.content} />
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-y border-[var(--ui-border)] px-[14px] py-4 md:gap-4 md:px-8 md:py-6">
          <ReactionButtons
            target="post"
            targetId={post.id}
            postId={post.id}
            scope={scope}
            teamSlug={teamSlug}
            initialState={reaction}
            initialHonorCount={post.likeCount}
            initialDislikeCount={post.dislikeCount}
          />
          <div className="flex items-center gap-2">
            {!post.blindedAt ? <ShareButton title={post.title} /> : null}
            {!canManage && !isGuestOwner ? <ReportButton target="post" postId={post.id} scope={scope} teamSlug={teamSlug} /> : null}
          </div>
        </div>

        <section aria-label={copyText("댓글")}>
          <div className="flex items-baseline gap-1 px-[14px] py-4 md:px-8 md:py-4">
            <h2 className="text-[15px] font-bold leading-[1.5] text-[var(--ui-ink)] md:text-lg"><Copy source={"댓글"} /></h2>
            <span className="text-[13px] font-medium leading-[1.5] text-[var(--tp)] md:text-base"><CommentCount fallback={post.commentCount} /></span>
            <span className="ml-auto hidden text-[13px] font-normal text-[var(--ui-muted)] md:block"><Copy source={"Ctrl + Enter로 등록"} /></span>
          </div>
          <div className="hidden px-4 pb-5 md:block md:px-8 md:pb-8">
            <CommentForm postId={post.id} scope={scope} teamSlug={teamSlug} isGuest={!viewerId} miniconPacks={miniconPacks} />
          </div>
        <CommentList comments={comments} deletedCommentIds={deletedCommentIds} commentReactions={commentReactions} scope={scope} teamSlug={teamSlug} viewerId={viewerId} currentGuestKey={currentGuestKey} miniconPacks={miniconPacks} managedAiCommentIds={managedAiCommentIds} />
        </section>
      </section>
      <div className="fixed inset-x-0 bottom-0 z-50 md:hidden">
        <CommentForm postId={post.id} scope={scope} teamSlug={teamSlug} isGuest={!viewerId} variant="mobileDock" miniconPacks={miniconPacks} />
      </div>
    </article>
    </CommentStateProvider>
  );
}
