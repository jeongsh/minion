import { useCopy } from "@/lib/i18n";
import { usePathname, useRouter } from 'expo-router';
import Ban from 'lucide-react-native/icons/ban';
import FileText from 'lucide-react-native/icons/file-text';
import Flag from 'lucide-react-native/icons/flag';
import Mail from 'lucide-react-native/icons/mail';
import MessageSquareText from 'lucide-react-native/icons/message-square-text';
import UserRound from 'lucide-react-native/icons/user-round';
import { useRef, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomSheet } from '@/components/bottom-sheet';
import { KeyboardAwareView } from '@/components/keyboard-aware-view';
import { RankAvatar } from '@/components/rank-avatar';
import { useMinionTheme } from '@/hooks/use-minion-theme';
import type { MobileCommunityActionDto, MobileCommunityAuthor } from '@/lib/api-client';
import { invalidateApiCache, mutateMobileApi } from '@/lib/api-client';
import { useAuth } from '@/providers/auth-provider';
import { displayAuthor } from './community-utils';

type Evidence = { target: 'post' | 'comment'; targetId: string };

export function CommunityAuthor({ author, customTrigger, detailMeta, evidence, hideAvatar = false, onBlocked, variant = 'comment' }: {
  author: MobileCommunityAuthor;
  customTrigger?: React.ReactNode;
  detailMeta?: React.ReactNode;
  evidence?: Evidence;
  onBlocked?: () => void;
  variant?: 'detail' | 'comment' | 'profile';
  hideAvatar?: boolean;
}) {
  const copyText = useCopy();
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { session, viewer } = useAuth();
  const { fonts, showToast, theme } = useMinionTheme();
  const triggerRef = useRef<View>(null);
  const menuRootRef = useRef<View>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{ left: number; top: number; width: number; maxHeight: number } | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [pending, setPending] = useState(false);
  const name = displayAuthor(author);
  const favoriteTeam = author.favoriteTeam;
  const guest = !author.id;
  const self = Boolean(author.id && author.id === (session?.user.id ?? viewer?.id));
  const messageRecipientId = self ? null : author.id;
  const navigationRows = (guest ? 0 : variant === 'profile' ? 2 : 3) + (messageRecipientId ? 1 : 0);
  const rowCount = navigationRows + (self ? 0 : 2);
  const menuHeight = rowCount * 40 + 14 + (!guest && !self ? 9 : 0);

  const requireLogin = () => {
    if (session) return true;
    router.push(`/login?next=${encodeURIComponent(pathname)}` as never);
    return false;
  };
  const openMenu = () => {
    setMenuPosition(null);
    setMenuOpen(true);
  };
  const positionMenu = (bottomInset: number) => {
    menuRootRef.current?.measureInWindow((rootX, rootY, width, height) => {
      if (!width || !height) return;
      triggerRef.current?.measureInWindow((x, y, _triggerWidth, triggerHeight) => {
        // The activity and Android Modal can have different window origins.
        const minLeft = insets.left + 12;
        const minTop = Math.max(12, insets.top + 12 - rootY);
        const right = width - insets.right - 12;
        const bottom = height - bottomInset - 12;
        const menuWidth = Math.min(208, Math.max(0, right - minLeft));
        const triggerTop = y - rootY;
        const triggerBottom = triggerTop + triggerHeight;
        const below = Math.max(0, bottom - Math.max(minTop, triggerBottom + 8));
        const above = Math.max(0, Math.min(bottom, triggerTop - 8) - minTop);
        const placeAbove = menuHeight > below && above > below;
        const maxHeight = placeAbove ? above : below;
        const top = placeAbove ? Math.min(bottom, triggerTop - 8) - Math.min(menuHeight, maxHeight) : Math.max(minTop, triggerBottom + 8);
        setMenuPosition({
          left: Math.max(minLeft, Math.min(x - rootX, right - menuWidth)),
          top,
          width: menuWidth,
          maxHeight,
        });
      });
    });
  };
  const navigate = (tab?: 'posts' | 'comments') => {
    setMenuOpen(false);
    if (!author.id) return;
    router.push(`/community/user/${author.id}${tab ? `?tab=${tab}` : ''}` as never);
  };
  const block = () => {
    setMenuOpen(false);
    if (!requireLogin() || (!author.id && !evidence)) return;
    Alert.alert(copyText('사용자 차단'), copyText("{0} 작성자의 글과 댓글을 내 화면에서 숨길까요?", [name]), [
      { style: 'cancel', text: copyText('취소') },
      {
        style: 'destructive',
        text: copyText('차단'),
        onPress: () => {
          setPending(true);
          void mutateMobileApi<MobileCommunityActionDto>('/api/mobile/v1/community/authors/actions', 'POST', {
            action: 'block',
            target: evidence?.target,
            targetId: evidence?.targetId,
            targetUserId: author.id,
          }).then(async (result) => {
            // 차단한 작성자의 글·댓글이 목록과 홈에서 바로 사라지도록 캐시를 비우고 다시 불러온다.
            await Promise.all([invalidateApiCache('/api/mobile/v1/community'), invalidateApiCache('/api/mobile/v1/home')]);
            showToast(result.message, 'success');
            onBlocked?.();
          }).catch((caught) => showToast(caught instanceof Error ? caught.message : copyText('사용자를 차단하지 못했습니다.'), 'error')).finally(() => setPending(false));
        },
      },
    ]);
  };
  const startReport = () => {
    setMenuOpen(false);
    if (!requireLogin() || (!author.id && !evidence)) return;
    setReason('');
    setReportOpen(true);
  };
  const submitReport = async () => {
    const value = reason.trim();
    if (!value || (!author.id && !evidence) || pending) return;
    setPending(true);
    try {
      const result = guest
        ? await mutateMobileApi<MobileCommunityActionDto>('/api/mobile/v1/community/reports', 'POST', { ...evidence!, reason: value })
        : await mutateMobileApi<MobileCommunityActionDto>('/api/mobile/v1/community/authors/actions', 'POST', { action: 'report', ...evidence, reason: value, targetUserId: author.id });
      setReportOpen(false);
      showToast(result.message, 'success');
    } catch (caught) {
      showToast(caught instanceof Error ? caught.message : copyText('신고를 접수하지 못했습니다.'), 'error');
    } finally {
      setPending(false);
    }
  };

  return (
    <View style={[styles.root, variant === 'comment' && !customTrigger ? styles.commentRoot : null]}>
      <Pressable
        accessibilityLabel={customTrigger ? copyText("{0} 사용자 메뉴", [name]) : `${guest ? copyText('비회원') : copyText("{0} 티어 프로필", [copyText(author.tier ?? '브론즈')])} ${name}${favoriteTeam ? copyText(", {0} 팬", [copyText(favoriteTeam.name)]) : ''}`}
        accessibilityRole="button"
        accessibilityState={{ expanded: menuOpen }}
        disabled={pending}
        onPress={openMenu}
        ref={triggerRef}
        style={[styles.trigger, variant === 'comment' && !customTrigger ? styles.commentTrigger : null, variant === 'detail' ? styles.detailTrigger : null]}
      >
        {customTrigger ?? <>
          {hideAvatar ? null : guest ? <GuestAvatar size={variant === 'detail' ? 'detail' : 'comment'} /> : <RankAvatar fallback={name} profileImageUrl={author.profileImage?.url} size={variant === 'profile' ? 'large' : variant === 'detail' ? 'detail' : 'comment'} tier={author.tier} />}
          <View style={styles.nameBlock}>
            <View style={styles.nameRow}>
              {favoriteTeam ? <TeamBadge primaryColor={favoriteTeam.primaryColor} shortName={favoriteTeam.shortName} teamName={favoriteTeam.name} /> : null}
              <Text numberOfLines={1} style={[styles.name, { color: theme.ink, ...(variant === 'profile' ? fonts.bold : fonts.medium), fontSize: variant === 'profile' ? 16 : 13, lineHeight: variant === 'profile' ? 20 : 18 }]}>{name}</Text>
            </View>
            {detailMeta ? <View style={styles.detailMeta}>{detailMeta}</View> : null}
          </View>
        </>}
      </Pressable>

      <Modal animationType="none" navigationBarTranslucent onRequestClose={() => setMenuOpen(false)} statusBarTranslucent transparent visible={menuOpen}>
        <KeyboardAwareView style={styles.menuRoot}>
          {({ bottomInset }) => <View collapsable={false} onLayout={() => positionMenu(bottomInset)} ref={menuRootRef} style={styles.menuRoot}>
            <Pressable accessibilityLabel={copyText("작성자 메뉴 닫기")} accessibilityRole="button" onPress={() => setMenuOpen(false)} style={StyleSheet.absoluteFill} />
            {menuPosition ? <View accessibilityRole="menu" accessibilityViewIsModal style={[styles.menu, { backgroundColor: theme.surface, borderColor: theme.border }, menuPosition]}>
              <ScrollView bounces={false} keyboardShouldPersistTaps="handled" style={styles.menuScroll}>
                {!guest && variant !== 'profile' ? <MenuItem icon={<UserRound color={theme.text} size={16} />} label={copyText("프로필 보기")} onPress={() => navigate()} /> : null}
                {!guest ? <MenuItem icon={<FileText color={theme.text} size={16} />} label={copyText("작성글 보기")} onPress={() => navigate('posts')} /> : null}
                {!guest ? <MenuItem icon={<MessageSquareText color={theme.text} size={16} />} label={copyText("작성 댓글 보기")} onPress={() => navigate('comments')} /> : null}
                {messageRecipientId ? <MenuItem icon={<Mail color={theme.text} size={16} />} label={copyText("쪽지 보내기")} onPress={() => {
                  setMenuOpen(false);
                  router.push({ pathname: '/me/messages', params: { to: messageRecipientId } });
                }} /> : null}
                {!self ? <>{!guest ? <View style={[styles.menuDivider, { backgroundColor: theme.border }]} /> : null}<MenuItem icon={<Ban color={theme.text} size={16} />} label={guest ? copyText("이 비회원 차단") : copyText("이 사용자 차단")} onPress={block} /><MenuItem danger icon={<Flag color="#dc2626" size={16} />} label={copyText("신고하기")} onPress={startReport} /></> : null}
              </ScrollView>
            </View> : null}
          </View>}
        </KeyboardAwareView>
      </Modal>

      <BottomSheet onClose={() => setReportOpen(false)} open={reportOpen} scrollable title={copyText("사용자 신고")}>
        <Text style={{ color: theme.text, ...fonts.regular, fontSize: 14, lineHeight: 21 }}>{copyText("신고 사유를 입력해주세요. 운영자가 관련 활동과 함께 확인합니다.")}</Text>
        <TextInput maxLength={1000} multiline onChangeText={setReason} placeholder={copyText("신고 사유")} placeholderTextColor={theme.muted} style={[styles.reasonInput, { borderColor: theme.border, color: theme.text, ...fonts.regular }]} textAlignVertical="top" value={reason} />
        <Pressable disabled={!reason.trim() || pending} onPress={() => void submitReport()} style={[styles.reportSubmit, { backgroundColor: reason.trim() && !pending ? '#dc2626' : theme.border }]}><Text style={{ color: '#fff', ...fonts.medium, fontSize: 14 }}>{pending ? copyText("접수 중") : copyText("신고하기")}</Text></Pressable>
      </BottomSheet>
    </View>
  );
}

function TeamBadge({ primaryColor, shortName, teamName }: { primaryColor: string; shortName: string; teamName: string }) {
  const copyText = useCopy();
  const { fonts } = useMinionTheme();
  return <View accessibilityLabel={copyText("{0} 팬", [teamName])} style={[styles.teamBadge, { backgroundColor: primaryColor }]}><Text numberOfLines={1} style={{ color: contrastAnchor(primaryColor), ...fonts.medium, fontSize: 12, lineHeight: 16 }}>{shortName}</Text></View>;
}

function contrastAnchor(hex: string) {
  const value = hex.replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(value)) return '#ffffff';
  const [r, g, b] = [0, 2, 4].map((index) => Number.parseInt(value.slice(index, index + 2), 16));
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return luminance > 0.58 ? '#111318' : '#ffffff';
}

export function GuestAvatar({ size }: { size: 'reply' | 'detail' | 'comment' }) {
  const { theme } = useMinionTheme();
  const dimension = size === 'detail' ? 36 : size === 'reply' ? 24 : 32;
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ alignItems: 'center', backgroundColor: theme.surfaceMuted, borderRadius: dimension / 2, height: dimension, justifyContent: 'center', width: dimension }}><UserRound color={theme.muted} size={size === 'detail' ? 21 : size === 'reply' ? 14 : 18} strokeWidth={1.7} /></View>;
}

function MenuItem({ danger = false, icon, label, onPress }: { danger?: boolean; icon: React.ReactNode; label: string; onPress: () => void }) {
  const copyText = useCopy();
  const { fonts, theme } = useMinionTheme();
  return <Pressable accessibilityRole="menuitem" onPress={onPress} style={styles.menuItem}>{icon}<Text style={{ color: danger ? '#dc2626' : theme.text, ...fonts.medium, fontSize: 14, lineHeight: 20 }}>{copyText(label)}</Text></Pressable>;
}

const styles = StyleSheet.create({
  root: { alignSelf: 'flex-start', minWidth: 0 },
  commentRoot: { width: '100%' },
  trigger: { alignItems: 'center', alignSelf: 'flex-start', borderColor: 'transparent', borderRadius: 8, flexDirection: 'row', gap: 10, maxWidth: '100%', minWidth: 0 },
  commentTrigger: { width: '100%' },
  detailTrigger: { gap: 12 },
  nameBlock: { flexShrink: 1, minWidth: 0 },
  nameRow: { alignItems: 'center', flexDirection: 'row', gap: 6, minWidth: 0 },
  name: { flexShrink: 1, minWidth: 0 },
  teamBadge: { borderRadius: 999, flexShrink: 0, justifyContent: 'center', minHeight: 20, paddingHorizontal: 6, paddingVertical: 2 },
  detailMeta: { marginTop: 0 },
  menuRoot: { flex: 1 },
  menuScroll: { flexGrow: 0, flexShrink: 1 },
  menu: { borderRadius: 12, borderWidth: 1, elevation: 12, padding: 6, position: 'absolute', shadowColor: '#000', shadowOffset: { height: 8, width: 0 }, shadowOpacity: 0.14, shadowRadius: 18, width: 208 },
  menuItem: { alignItems: 'center', borderRadius: 8, flexDirection: 'row', gap: 10, height: 40, paddingHorizontal: 12 },
  menuDivider: { height: 1, marginVertical: 4 },
  reasonInput: { borderRadius: 10, borderWidth: 1, fontSize: 14, lineHeight: 21, marginTop: 14, minHeight: 112, padding: 12 },
  reportSubmit: { alignItems: 'center', borderRadius: 8, height: 40, justifyContent: 'center', marginTop: 12, paddingHorizontal: 16 },
});
