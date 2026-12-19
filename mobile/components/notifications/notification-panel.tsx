import { useLocale } from 'use-intl';
import { localizedElapsedTime } from '@/lib/schedule-dates';
import { useCopy } from "@/lib/i18n";
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import Bell from 'lucide-react-native/icons/bell';
import CheckCheck from 'lucide-react-native/icons/check-check';
import MessageCircle from 'lucide-react-native/icons/message-circle';
import Radio from 'lucide-react-native/icons/radio';
import Star from 'lucide-react-native/icons/star';
import Trash2 from 'lucide-react-native/icons/trash-2';
import UserRound from 'lucide-react-native/icons/user-round';
import Video from 'lucide-react-native/icons/video';
import X from 'lucide-react-native/icons/x';
import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BottomSheet } from '@/components/bottom-sheet';
import { useMinionTheme } from '@/hooks/use-minion-theme';
import { resolveApiAssetUrl } from '@/lib/api-client';
import { type InAppNotification, type InAppNotificationKind, useInAppNotifications } from '@/providers/in-app-notifications-provider';

function iconFor(kind: InAppNotificationKind): LucideIcon {
  if (kind === 'match_live' || kind === 'match_event') return Radio;
  if (kind === 'rating_open') return Star;
  if (kind === 'team_video') return Video;
  if (kind === 'player_live') return UserRound;
  if (kind === 'post_activity') return MessageCircle;
  return Bell;
}

function relativeTime(value: string, locale: string) {
  if (locale !== 'ko') return localizedElapsedTime(value, locale);
  const elapsed = Math.max(0, Date.now() - new Date(value).getTime());
  const minutes = Math.floor(elapsed / 60_000);
  if (minutes < 1) return '방금';
  if (minutes < 60) return `${minutes}분 전`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}시간 전`;
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'numeric' }).format(new Date(value));
}

function NotificationRow({ notification, onClose }: { notification: InAppNotification; onClose: () => void }) {
  const copyText = useCopy();
  const locale = useLocale();
  const router = useRouter();
  const { fonts, theme } = useMinionTheme();
  const { markNotificationRead, removeNotification } = useInAppNotifications();
  const Icon = iconFor(notification.kind);
  const imageUrl = resolveApiAssetUrl(notification.imageUrl ?? notification.matchEvent?.rightImageSrc ?? notification.matchEvent?.leftImageSrc);
  const eventKind = notification.matchEvent?.kind ?? notification.matchEventKind;
  const fillThumbnail = eventKind === 'kill' || notification.kind === 'team_video';
  const unread = !notification.readAt;

  const open = () => {
    markNotificationRead(notification.id);
    if (notification.href) {
      onClose();
      router.push(notification.href as never);
    }
  };

  return (
    <View style={[styles.row, { backgroundColor: unread ? theme.surface : 'transparent', borderColor: theme.border }]}>
      <Pressable accessibilityLabel={copyText("{0} 알림{1}", [copyText(notification.title), copyText(unread ? ', 읽지 않음' : '')])} onPress={open} style={styles.rowMain}>
        <View style={[styles.iconBox, { backgroundColor: theme.card, overflow: 'hidden' }]}>
          {imageUrl ? (
            <Image contentFit={fillThumbnail ? 'cover' : 'contain'} source={{ uri: imageUrl }} style={fillThumbnail ? styles.imageFill : styles.imageContain} />
          ) : <Icon color={theme.muted} size={17} />}
          {unread ? <View accessibilityElementsHidden style={[styles.unreadDot, { backgroundColor: theme.accent, borderColor: theme.surface }]} /> : null}
        </View>
        <View style={styles.copy}>
          <View style={styles.titleRow}>
            <Text numberOfLines={1} style={[styles.title, { color: unread ? theme.ink : theme.muted }, unread ? fonts.bold : fonts.medium]}>{copyText(notification.title)}</Text>
            <Text style={[styles.time, { color: theme.muted }, fonts.medium]}>{relativeTime(notification.createdAt, locale)}</Text>
          </View>
          {notification.description ? <Text numberOfLines={2} style={[styles.description, { color: theme.muted }, fonts.regular]}>{copyText(notification.description)}</Text> : null}
        </View>
      </Pressable>
      <Pressable accessibilityLabel={copyText("{0} 알림 삭제", [copyText(notification.title)])} hitSlop={4} onPress={() => removeNotification(notification.id)} style={styles.removeButton}>
        <X color={theme.muted} size={15} />
      </Pressable>
    </View>
  );
}

export function NotificationPanel({ onClose, open }: { onClose: () => void; open: boolean }) {
  const copyText = useCopy();
  const { fonts, theme } = useMinionTheme();
  const { clearNotifications, markAllNotificationsRead, notifications, unreadCount } = useInAppNotifications();
  const actions = (
    <>
      {unreadCount > 0 ? (
        <Pressable accessibilityLabel={copyText("읽지 않은 알림 {0}개 모두 읽음 처리", [unreadCount])} onPress={markAllNotificationsRead} style={styles.actionButton}>
          <CheckCheck color={theme.muted} size={15} />
          <Text style={{ color: theme.muted, ...fonts.medium, fontSize: 13 }}>{copyText("모두 읽음")}</Text>
        </Pressable>
      ) : null}
      {notifications.length > 0 ? (
        <Pressable accessibilityLabel={copyText("알림 모두 비우기")} onPress={clearNotifications} style={styles.actionButton}>
          <Trash2 color={theme.muted} size={15} />
          <Text style={{ color: theme.muted, ...fonts.medium, fontSize: 13 }}>{copyText("비우기")}</Text>
        </Pressable>
      ) : null}
    </>
  );

  return (
    <BottomSheet
      actions={actions}
      onClose={onClose}
      open={open}
      scrollable={notifications.length > 0}
      title={copyText("알림")}>
      {notifications.length > 0 ? (
        <View style={styles.list}>
          {notifications.map((notification) => <NotificationRow key={notification.id} notification={notification} onClose={onClose} />)}
        </View>
      ) : (
        <View style={styles.empty}>
          <Bell color={theme.muted} size={23} />
          <Text style={{ color: theme.ink, ...fonts.bold, fontSize: 15, lineHeight: 22.5, marginTop: 8 }}>{copyText("새 알림이 없습니다")}</Text>
          <Text style={{ color: theme.muted, ...fonts.regular, fontSize: 13, lineHeight: 19.5, marginTop: 4 }}>{copyText("새 소식이 도착하면 여기에 표시됩니다.")}</Text>
        </View>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  actionButton: { alignItems: 'center', flexDirection: 'row', gap: 4, minHeight: 36, paddingHorizontal: 8 },
  copy: { flex: 1, justifyContent: 'center', minHeight: 36, minWidth: 0 },
  description: { fontSize: 13, lineHeight: 18 },
  empty: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 48 },
  iconBox: { alignItems: 'center', borderRadius: 8, height: 36, justifyContent: 'center', position: 'relative', width: 36 },
  imageContain: { height: 20, width: 20 },
  imageFill: { height: 36, width: 36 },
  list: { gap: 4 },
  removeButton: { alignItems: 'center', alignSelf: 'center', height: 32, justifyContent: 'center', width: 32 },
  row: { alignItems: 'flex-start', borderRadius: 12, borderWidth: 1, flexDirection: 'row', gap: 6, paddingHorizontal: 10, paddingVertical: 10 },
  rowMain: { alignItems: 'flex-start', flex: 1, flexDirection: 'row', gap: 10, minWidth: 0 },
  time: { fontSize: 13, lineHeight: 18 },
  title: { flex: 1, fontSize: 15, lineHeight: 18, minWidth: 0 },
  titleRow: { alignItems: 'baseline', flexDirection: 'row', gap: 8 },
  unreadDot: { borderRadius: 4, borderWidth: 2, height: 8, position: 'absolute', right: 2, top: 2, width: 8 },
});
