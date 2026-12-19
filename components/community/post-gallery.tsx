import { useCopy } from "@/components/use-copy";
import { Copy } from "@/components/i18n";
import Link from "next/link";

import { RelativeDate } from "@/components/community/relative-date";
import { boardLabel, type BoardScope } from "@/lib/community/boards";
import { isHotPost } from "@/lib/community/hot";
import type { CommunityPostDetail } from "@/lib/community/types";
import { KitschEmptyState } from "@/components/ui/kitsch-empty-state";

export function PostGallery({
  posts,
  scope,
  teamSlug,
}: {
  posts: CommunityPostDetail[];
  scope: BoardScope;
  teamSlug?: string;
}) {
  const copyText = useCopy();
  const detailHref = (postId: string) =>
    scope === "team" && teamSlug
      ? `/fan/${teamSlug}/community/post/${postId}`
      : `/community/post/${postId}`;

  if (posts.length === 0) {
    return (
      <KitschEmptyState
        character="megapon"
        title={copyText("첫 글 자리 비워뒀어요")}
        body={copyText("새 얘기 올라오면 바로 여기서 보여드릴게요.")}
        compact
      />
    );
  }

  return (
    <ul className="overflow-hidden rounded-[14px] border border-[var(--ui-border)] bg-[var(--ui-surface)]">
      {posts.map((post) => (
        <li key={post.id} className="border-b border-[var(--ui-border)] last:border-b-0">
          <Link
            href={detailHref(post.id)}
            className="grid grid-cols-[88px_1fr] items-center gap-[14px] px-4 py-3 transition-colors hover:bg-[var(--ui-surface-muted)]"
          >
            <div className="h-[56px] w-[88px] overflow-hidden rounded-[9px] border border-[var(--ui-border)] bg-[var(--ui-surface-muted)]">
              {post.thumbnailUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={post.thumbnailUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center p-2">
                  <p className="line-clamp-3 text-center text-[13px] leading-tight text-[var(--ui-muted)]">
                    {post.excerpt || <Copy source={"내용 없음"} />}
                  </p>
                </div>
              )}
            </div>

            <div className="grid h-[56px] min-w-0 grid-rows-[16px_16px_16px] content-between">
              <div className="flex items-center gap-[5px]">
                <span className="inline-flex rounded-[4px] bg-[var(--surface-1,#f2f0ec)] px-2 py-[3px] text-[13px] font-semibold leading-none text-[var(--ink-2,#6d6c76)]">
                  <Copy source={boardLabel(scope, post.boardType)} />
                </span>
                {isHotPost(post) && (
                  <span className="inline-flex rounded-[4px] bg-[var(--ink,#16151b)] px-1.5 py-[1px] text-[13px] font-medium leading-none text-[var(--background)]">
                    HOT
                  </span>
                )}
              </div>
              <h3 className="h-5 truncate text-[15px] font-extrabold leading-5 text-[var(--ui-ink)]">{post.title}</h3>
              <div className="flex h-[16px] items-center gap-x-2 overflow-hidden whitespace-nowrap text-[13px] font-semibold leading-[16px] text-[var(--ui-muted)]">
                <RelativeDate value={post.createdAt} />
                <span aria-hidden>·</span>
                <span><Copy source={"명예"} /> {post.likeCount}</span>
                <span aria-hidden>·</span>
                <span><Copy source={"댓글"} /> {post.commentCount}</span>
                <span aria-hidden>·</span>
                <span><Copy source={"조회"} /> {post.viewCount}</span>
              </div>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
