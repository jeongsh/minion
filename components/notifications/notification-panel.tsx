"use client";

import { useLocale } from "next-intl";

import { useCopy } from "@/components/i18n";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { Bell, CheckCheck, MessageCircle, Radio, Star, Trash2, UserRound, Video, X } from "lucide-react";

import { navigateFromAdDocument } from "@/components/ads/ad-runtime";
import { ControlledDialog, dialogBodyClassName, DialogSheetHeader } from "@/components/responsive/adaptive-dialog";
import { useDismissOnOutside } from "@/components/ui/use-dismiss-on-outside";
import { focusNotificationComment } from "@/components/notifications/notification-context";
import type { AppNotification, NotificationKind } from "@/lib/notifications";

type ReadNotification = (id: string) => Promise<void> | void;

function NotificationTypeIcon({ kind }: { kind: NotificationKind }) {
  if (kind === "match_live" || kind === "match_event") return <Radio size={17} />;
  if (kind === "rating_open") return <Star size={17} />;
  if (kind === "team_video") return <Video size={17} />;
  if (kind === "player_live") return <UserRound size={17} />;
  if (kind === "post_activity") return <MessageCircle size={17} />;
  return <Bell size={17} />;
}

function relativeTime(value: string, locale: string) {
  const elapsed = Math.max(0, Date.now() - new Date(value).getTime());
  const minutes = Math.floor(elapsed / 60_000);
  if (locale !== "ko" && minutes < 1440) {
    const relative = new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "short" });
    if (minutes < 1) return relative.format(0, "second");
    return minutes < 60 ? relative.format(-minutes, "minute") : relative.format(-Math.floor(minutes / 60), "hour");
  }
  if (minutes < 1) return "방금";
  if (minutes < 60) return `${minutes}분 전`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}시간 전`;
  return new Intl.DateTimeFormat(locale, { month: "numeric", day: "numeric" }).format(new Date(value));
}

function NotificationRow({
  notification,
  onRead,
  onRemove,
  onClose,
}: {
  notification: AppNotification;
  onRead: ReadNotification;
  onRemove: (id: string) => void;
  onClose: () => void;
}) {
  const copyText = useCopy();
  const locale = useLocale();
  const router = useRouter();
  const { href, readAt } = notification;
  const eventImage = notification.matchEvent?.rightImageSrc ?? notification.matchEvent?.leftImageSrc;
  const imageUrl = notification.imageUrl ?? eventImage;
  const useObjectiveMask = Boolean(
    eventImage
    && (notification.matchEvent?.kind === "tower" || notification.matchEvent?.kind === "inhibitor"),
  );
  const content = (
    <>
      <span className="relative grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-[var(--ui-card-bg)] text-[var(--ui-muted)]">
        {imageUrl && useObjectiveMask ? (
          <span
            aria-hidden="true"
            className="h-5 w-5 bg-[var(--ui-muted)]"
            style={{
              WebkitMaskImage: `url(${imageUrl})`,
              WebkitMaskPosition: "center",
              WebkitMaskRepeat: "no-repeat",
              WebkitMaskSize: "contain",
              maskImage: `url(${imageUrl})`,
              maskPosition: "center",
              maskRepeat: "no-repeat",
              maskSize: "contain",
            }}
          />
        ) : imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt="" className={notification.matchEvent?.kind === "kill" || notification.kind === "team_video" ? "h-full w-full object-cover" : "h-5 w-5 object-contain"} />
        ) : <NotificationTypeIcon kind={notification.kind} />}
        {!notification.readAt ? <span className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-[var(--accent)] ring-2 ring-[var(--ui-surface)]" aria-hidden /> : null}
      </span>
      <span className="flex min-h-9 min-w-0 flex-1 flex-col justify-center">
        <span className="flex items-baseline gap-2">
          <span className={`min-w-0 flex-1 truncate text-[15px] leading-[18px] ${notification.readAt ? "font-medium text-[var(--ui-muted)]" : "font-bold text-[var(--ui-ink)]"}`}>{copyText(notification.title)}</span>
          <time dateTime={notification.createdAt} className="shrink-0 text-[13px] leading-[18px] font-medium text-[var(--ui-muted)]">{relativeTime(notification.createdAt, locale)}</time>
        </span>
        {notification.description ? <span className="line-clamp-2 text-[13px] leading-[18px] text-[var(--ui-muted)]">{copyText(notification.description)}</span> : null}
      </span>
    </>
  );

  return (
    <div className={`flex items-start gap-1.5 rounded-xl border border-[var(--ui-border)] px-2.5 py-2.5 transition ${notification.readAt ? "bg-transparent" : "bg-[var(--ui-surface)]"}`}>
      {href ? (
        <Link
          href={href}
          data-defer-ad-navigation={!readAt ? "" : undefined}
          onClick={(event) => {
            const read = readAt ? undefined : onRead(notification.id);
            onClose();
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
            if (focusNotificationComment(href)) {
              event.preventDefault();
              return;
            }
            if (readAt) return;

            event.preventDefault();
            const { href: destination, origin } = event.currentTarget;
            const navigate = () => {
              if (origin !== window.location.origin) {
                window.location.assign(destination);
              } else if (!navigateFromAdDocument(destination)) {
                router.push(href);
              }
            };
            // A document load can fetch the inbox again as soon as it starts.
            if (read) void read.then(navigate);
            else navigate();
          }}
          className="flex min-w-0 flex-1 items-start gap-2.5 rounded-md"
        >{content}</Link>
      ) : (
        <button type="button" onClick={() => onRead(notification.id)} className="flex min-w-0 flex-1 items-start gap-2.5 rounded-md text-left">{content}</button>
      )}
      <button type="button" onClick={() => onRemove(notification.id)} className="grid h-8 w-8 shrink-0 self-center place-items-center rounded-lg text-[var(--ui-muted)] hover:bg-[var(--ui-card-hover)] hover:text-[var(--ui-ink)]" aria-label={copyText("{0} 알림 삭제", [copyText(notification.title)])}><X size={15} /></button>
    </div>
  );
}

export function NotificationPanel({
  open,
  onClose,
  notifications,
  unreadCount,
  onRead,
  onReadAll,
  onRemove,
  onClear,
}: {
  open: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  unreadCount: number;
  onRead: ReadNotification;
  onReadAll: () => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}) {
  const copyText = useCopy();
  const panelRef = useRef<HTMLDivElement>(null);

  // 데스크톱(1200px+)은 배경막 없이 루트가 pointer-events-none이라 바깥 클릭을 직접 감지한다.
  // 모바일은 배경막이 루트 안에 있어 여기서 무시되고 배경막 onClick이 닫는다.
  useDismissOnOutside(open, [panelRef], onClose, "[data-notification-trigger]");

  if (!open) return null;

  return (
    <ControlledDialog open={open} onClose={onClose} labelledBy="notification-panel-title" desktopPopover panelClassName="notification-panel-dialog">
      <div ref={panelRef} className="flex min-h-0 flex-col">
        <DialogSheetHeader
          actions={<>
            {unreadCount > 0 ? <button type="button" onClick={onReadAll} className="flex min-h-9 items-center gap-1 rounded-lg px-2 text-[13px] font-medium text-[var(--ui-muted)] hover:bg-[var(--ui-card-hover)] hover:text-[var(--ui-ink)]"><CheckCheck size={15} />{copyText("모두 읽음")}</button> : null}
            {notifications.length > 0 ? <button type="button" onClick={onClear} className="flex min-h-9 items-center gap-1 rounded-lg px-2 text-[13px] font-medium text-[var(--ui-muted)] hover:bg-[var(--ui-card-hover)] hover:text-[var(--ui-ink)]"><Trash2 size={15} />{copyText("비우기")}</button> : null}
          </>}
          handleClassName="min-[1200px]:hidden"
          onClose={onClose}
          title={copyText("알림")}
          titleId="notification-panel-title"
        />

        <div className={dialogBodyClassName}>
          {notifications.length > 0 ? (
            <div className="space-y-1 min-[1200px]:space-y-1.5">
              {notifications.map((notification) => <NotificationRow key={notification.id} notification={notification} onRead={onRead} onRemove={onRemove} onClose={onClose} />)}
            </div>
          ) : (
            <div className="px-3 py-12 text-center min-[1200px]:py-14">
              <Bell className="mx-auto text-[var(--ui-muted)]" size={23} />
              <p className="mt-2 text-[15px] font-bold text-[var(--ui-ink)]">{copyText("새 알림이 없습니다")}</p>
              <p className="mt-1 text-[13px] text-[var(--ui-muted)]">{copyText("새 소식이 도착하면 여기에 표시됩니다.")}</p>
            </div>
          )}
        </div>
      </div>
    </ControlledDialog>
  );
}
