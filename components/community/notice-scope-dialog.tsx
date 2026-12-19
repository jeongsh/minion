"use client";

import { Copy, useCopy } from "@/components/i18n";
import { useId, useState } from "react";

import { ControlledDialog, DialogSheetHeader, dialogBodyClassName } from "@/components/responsive/adaptive-dialog";
import { Button } from "@/components/ui/button";

export type NoticeScope = "board" | "global";

export function NoticeScopeDialog({
  value,
  onClose,
  onApply,
  pending = false,
  error,
  draft = false,
}: {
  value: NoticeScope | null;
  onClose: () => void;
  onApply: (value: NoticeScope | null) => void;
  pending?: boolean;
  error?: string | null;
  draft?: boolean;
}) {
  const copyText = useCopy();
  const titleId = useId();
  const [global, setGlobal] = useState(value === "global");
  const close = () => { if (!pending) onClose(); };

  return (
    <ControlledDialog open onClose={close} dismissible={!pending} labelledBy={titleId} panelClassName="sm:max-w-sm">
      <div className="contents" data-community-owner-dialog>
        <DialogSheetHeader onClose={close} title={copyText("공지 범위")} titleId={titleId} titleClassName="type-subheading !text-[length:var(--type-subheading)]" />
        <div className={dialogBodyClassName}>
          <label className="type-dialog-copy flex min-h-11 cursor-pointer items-center gap-3 text-sm text-[var(--ui-ink)]">
            <input type="checkbox" className="size-4 accent-[var(--ui-ink)]" checked={global} disabled={pending} onChange={(event) => setGlobal(event.target.checked)} />
            {copyText("전체 팬톡에 공지")}
          </label>
          <p className="type-meta text-[length:var(--type-meta)] text-[var(--ui-muted)]">{global ? copyText("메인과 모든 팀 팬톡에 표시됩니다.") : copyText("현재 게시판에 표시됩니다.")}</p>
          {error ? <p role="alert" className="type-dialog-copy mt-2 text-sm text-red-500"><Copy source={error} /></p> : null}
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            {value ? (
              <Button type="button" variant="neutral" disabled={pending} onClick={() => onApply(null)}>{copyText("공지 해제")}</Button>
            ) : null}
            <Button type="button" variant="primary" disabled={pending} onClick={() => onApply(global ? "global" : "board")}>
              {pending ? copyText("저장 중") : draft || value ? copyText("적용") : copyText("공지 등록")}
            </Button>
          </div>
        </div>
      </div>
    </ControlledDialog>
  );
}
