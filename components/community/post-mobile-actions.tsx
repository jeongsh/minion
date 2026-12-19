"use client";

import { useCopy } from "@/components/i18n";
import { MoreVertical } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { PostOwnerActions } from "@/components/community/post-owner-actions";
import { PostNoticeAction } from "@/components/community/post-notice-action";
import type { BoardScope } from "@/lib/community/boards";

export function PostMobileActions({
  postId,
  scope,
  teamSlug,
  isNotice,
  isGlobalNotice,
  canSetNotice,
  canManage,
  guest = false,
}: {
  postId: string;
  scope: BoardScope;
  teamSlug?: string;
  isNotice: boolean;
  isGlobalNotice?: boolean;
  canSetNotice: boolean;
  canManage: boolean;
  guest?: boolean;
}) {
  const copyText = useCopy();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | TouchEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest("[data-community-owner-dialog]")) return;
      if (!rootRef.current?.contains(target)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("touchstart", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("touchstart", close);
    };
  }, [open]);

  if (!canSetNotice && !canManage) return null;

  return (
    <div ref={rootRef} className="fixed right-1 top-0 z-[60] md:hidden">
      <button type="button" onClick={() => setOpen((value) => !value)} className="grid h-12 w-11 place-items-center rounded-lg text-[var(--ui-ink)] outline-none focus-visible:bg-[var(--ui-surface-muted)]" aria-label={copyText("게시글 관리 메뉴")} aria-haspopup="menu" aria-expanded={open}>
        <MoreVertical size={21} strokeWidth={2} />
      </button>
      {open ? (
        <div role="menu" className="absolute right-1 top-11 w-40 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface)] p-1.5 shadow-xl shadow-black/15">
          {canSetNotice ? <PostNoticeAction postId={postId} scope={scope} teamSlug={teamSlug} isNotice={isNotice} isGlobalNotice={isGlobalNotice} menu /> : null}
          {canSetNotice && canManage ? <div className="my-1 border-t border-[var(--ui-border)]" /> : null}
          {canManage ? <PostOwnerActions postId={postId} scope={scope} teamSlug={teamSlug} guest={guest} variant="menu" /> : null}
        </div>
      ) : null}
    </div>
  );
}
