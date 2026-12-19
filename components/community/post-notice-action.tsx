"use client";

import { useCopy } from "@/components/i18n";
import { Megaphone } from "lucide-react";
import { useState, useTransition } from "react";

import { NoticeScopeDialog, type NoticeScope } from "@/components/community/notice-scope-dialog";
import { setPostNoticeInlineAction } from "@/lib/community/admin-actions";
import type { BoardScope } from "@/lib/community/boards";

export function PostNoticeAction({ postId, scope, teamSlug, isNotice, isGlobalNotice, menu = false }: {
  postId: string;
  scope: BoardScope;
  teamSlug?: string;
  isNotice: boolean;
  isGlobalNotice?: boolean;
  menu?: boolean;
}) {
  const copyText = useCopy();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const value = isGlobalNotice ? "global" : isNotice ? "board" : null;

  const apply = (noticeScope: NoticeScope | null) => {
    setError(null);
    startTransition(async () => {
      const result = await setPostNoticeInlineAction({ postId, scope, teamSlug, noticeScope });
      if (result.ok) setOpen(false);
      else setError(result.error);
    });
  };

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        className={menu
          ? "type-ui flex h-10 w-full items-center gap-2.5 rounded-lg px-3 text-sm font-medium text-[var(--ui-text)] hover:bg-[var(--ui-surface-muted)]"
          : "type-ui inline-flex h-9 items-center justify-center gap-1.5 rounded-[var(--ui-control-radius)] border border-[var(--ui-border)] px-3.5 text-sm font-medium text-[var(--ui-text)] hover:bg-[var(--ui-surface-muted)]"}
      >
        <Megaphone size={15} strokeWidth={1.8} />
        {isNotice ? copyText("공지 설정") : copyText("공지 등록")}
      </button>
      {open ? <NoticeScopeDialog value={value} onClose={() => setOpen(false)} onApply={apply} pending={pending} error={error} /> : null}
    </>
  );
}
