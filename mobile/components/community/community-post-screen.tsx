import { useLocale } from 'use-intl';
import { useCopy } from "@/lib/i18n";
import { Image } from 'expo-image';
import { useIsFocused } from '@react-navigation/native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronUp from 'lucide-react-native/icons/chevron-up';
import Eye from 'lucide-react-native/icons/eye';
import EyeOff from 'lucide-react-native/icons/eye-off';
import Ellipsis from 'lucide-react-native/icons/ellipsis';
import Flag from 'lucide-react-native/icons/flag';
import SendHorizontal from 'lucide-react-native/icons/send-horizontal';
import Sticker from 'lucide-react-native/icons/sticker';
import ThumbsDown from 'lucide-react-native/icons/thumbs-down';
import ThumbsUp from 'lucide-react-native/icons/thumbs-up';
import Trash2 from 'lucide-react-native/icons/trash-2';
import X from 'lucide-react-native/icons/x';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Keyboard, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, type TextStyle, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomSheet } from '@/components/bottom-sheet';
import { KeyboardAwareView } from '@/components/keyboard-aware-view';
import { ContentBanner } from '@/components/ads/content-banner';
import { notifyAdViewportChanged } from '@/lib/ad-viewport';
import { minionType } from '@/constants/minion-design';
import { getMinionTeam } from '@/constants/teams';
import { ErrorState } from '@/components/feedback-states';
import { RankAvatar } from '@/components/rank-avatar';
import { useMinionTheme } from '@/hooks/use-minion-theme';
import { useKeyboardLayout } from '@/hooks/use-keyboard-layout';
import type { MobileCommunityActionDto, MobileCommunityAuthor, MobileCommunityComment, MobileCommunityCommentMutationDto, MobileCommunityPostDetailDto, MobileCommunityReactionDto, MobileMiniconItem } from '@/lib/api-client';
import { invalidateApiCache, mutateMobileApi, resolveApiAssetUrl } from '@/lib/api-client';
import { fanAccentText } from '@/lib/fan-colors';
import { useScreenQuery } from '@/hooks/use-screen-query';
import { usePullRefreshIndicator } from '@/hooks/use-pull-refresh-indicator';
import { useAuth } from '@/providers/auth-provider';
import { CommunityPostContent } from './community-post-content';
import { CommunityAuthor, GuestAvatar } from './community-author';
import { COMMENT_MAX_LENGTH, displayAuthor, formatCommunityDate, type CommunityScope } from './community-utils';
import { MiniconPicker, rememberMiniconUse } from './minicon-picker';
import { MAX_COMMENT_REPLY_DEPTH } from '../../../packages/contracts/src/community-comment-thread';

type ReportTarget = { target: 'post' | 'comment'; targetId: string };

export function CommunityPostScreen({ scope = 'hub' }: { scope?: CommunityScope }) {
  const locale = useLocale();
  const copyText = useCopy();
  const params = useLocalSearchParams<{ postId: string; team?: string | string[] }>();
  const { postId } = params;
  const isFocused = useIsFocused();
  const { loading: authLoading, session } = useAuth();
  const teamSlug = Array.isArray(params.team) ? params.team[0] : params.team;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { fonts, showToast, theme } = useMinionTheme();
  const team = scope === 'team' ? getMinionTeam(teamSlug) : null;
  const accent = team ? fanAccentText(team.primaryColor) : theme.accent;
  const basePath = teamSlug && scope === 'team' ? `/fan/${teamSlug}/community` : '/community';
  const path = `/api/mobile/v1/community/posts/${encodeURIComponent(postId ?? '')}${teamSlug && scope === 'team' ? `?team=${encodeURIComponent(teamSlug)}` : ''}`;
  const { data, error, loading, refresh, refreshControl } = useScreenQuery<MobileCommunityPostDetailDto>(path, { cache: 'memory', cacheScope: session?.user.id ?? 'guest', enabled: Boolean(postId) && !authLoading && isFocused });
  const scrollRef = useRef<ScrollView>(null);
  const { onPullScroll, indicator: pullIndicator } = usePullRefreshIndicator(refreshControl.props.refreshing, insets.top + 48, accent);
  const [comment, setComment] = useState('');
  const [replyTo, setReplyTo] = useState<MobileCommunityComment | null>(null);
  const [miniconOpen, setMiniconOpen] = useState(false);
  const [selectedMinicons, setSelectedMinicons] = useState<MobileMiniconItem[]>([]);
  const [doubleMode, setDoubleMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [ownerMenuOpen, setOwnerMenuOpen] = useState(false);
  const [reportPending, setReportPending] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [collapsedReplies, setCollapsedReplies] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    setComment('');
    setReplyTo(null);
    setMiniconOpen(false);
    setSelectedMinicons([]);
    setDoubleMode(false);
    setOwnerMenuOpen(false);
    setReportPending(false);
    setReportReason('');
    setReportTarget(null);
    setRevealed(false);
    setCollapsedReplies(new Set());
    scrollRef.current?.scrollTo({ animated: false, y: 0 });
  }, [postId]);
  const roots = useMemo(() => data?.comments.filter((item) => !item.parentId) ?? [], [data?.comments]);
  const orderedRoots = useMemo(() => {
    const best = roots
      .filter((item) => item.isBest)
      .sort((a, b) => (b.likeCount - b.dislikeCount) - (a.likeCount - a.dislikeCount) || b.likeCount - a.likeCount);
    return [...best, ...roots.filter((item) => !item.isBest)];
  }, [roots]);
  const replies = useMemo(() => {
    const map = new Map<string, MobileCommunityComment[]>();
    for (const item of data?.comments ?? []) {
      if (!item.parentId) continue;
      const children = map.get(item.parentId) ?? [];
      children.push(item);
      map.set(item.parentId, children);
    }
    return map;
  }, [data?.comments]);
  const toggleReplies = (commentId: string) => {
    setCollapsedReplies((current) => {
      const next = new Set(current);
      if (next.has(commentId)) next.delete(commentId);
      else next.add(commentId);
      return next;
    });
  };
  const refreshCommunityData = () => {
    void invalidateApiCache('/api/mobile/v1/community/posts');
    void invalidateApiCache('/api/mobile/v1/home');
  };
  const finishReply = (target: MobileCommunityComment | null) => {
    if (target) {
      setCollapsedReplies(current => {
        const next = new Set(current);
        next.delete(target.id);
        if (target.parentId) next.delete(target.parentId);
        return next.size === current.size ? current : next;
      });
    }
    setReplyTo(current => current === target ? null : current);
  };

  const react = async (target: 'post' | 'comment', targetId: string, kind: 'honor' | 'dislike') => {
    const result = await mutateMobileApi<MobileCommunityReactionDto>('/api/mobile/v1/community/reactions', 'POST', { kind, target, targetId });
    refreshCommunityData();
    return result;
  };
  const startReport = (target: 'post' | 'comment', targetId: string) => {
    setReportReason('');
    setReportTarget({ target, targetId });
  };
  const submitReport = async () => {
    const reason = reportReason.trim();
    if (!reason || !reportTarget || reportPending) return;
    setReportPending(true);
    try {
      const result = await mutateMobileApi<MobileCommunityActionDto>('/api/mobile/v1/community/reports', 'POST', { reason, scope: data?.scope ?? 'hub', ...reportTarget });
      setReportTarget(null);
      setReportReason('');
      showToast(result.message, 'success');
    } catch (caught) {
      showToast(caught instanceof Error ? caught.message : copyText('잠시 후 다시 시도해주세요.'), 'error');
    } finally {
      setReportPending(false);
    }
  };
  const submitComment = async () => {
    const content = comment.trim();
    if (!content || submitting || !data) return;
    setSubmitting(true);
    try {
      await mutateMobileApi<MobileCommunityCommentMutationDto>('/api/mobile/v1/community/comments', 'POST', { content, parentId: replyTo?.id ?? null, postId: data.id });
      showToast(replyTo ? copyText('답글 등록 완료') : copyText('댓글 등록 완료'), 'success');
      setComment(''); finishReply(replyTo); setMiniconOpen(false); refreshCommunityData();
    } catch (caught) { showToast(caught instanceof Error ? caught.message : copyText('댓글을 등록하지 못했습니다. 다시 시도해 주세요.'), 'error'); }
    finally { setSubmitting(false); }
  };
  const submitMinicons = async (items: MobileMiniconItem[]) => {
    if (submitting || !data) return;
    setSubmitting(true);
    setComment('');
    setMiniconOpen(false);
    setSelectedMinicons([]);
    try {
      await mutateMobileApi<MobileCommunityCommentMutationDto>('/api/mobile/v1/community/comments', 'POST', {
        miniconItemIds: items.map((item) => item.id),
        parentId: replyTo?.id ?? null,
        postId: data.id,
      });
      items.forEach((item) => { void rememberMiniconUse(item.id); });
      finishReply(replyTo);
      showToast(replyTo ? copyText('답글 등록 완료') : copyText('댓글 등록 완료'), 'success');
      refreshCommunityData();
    } catch (caught) {
      showToast(caught instanceof Error ? caught.message : copyText('미니콘을 등록하지 못했습니다.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };
  const selectMinicon = (item: MobileMiniconItem) => {
    if (!doubleMode) {
      void submitMinicons([item]);
      return;
    }
    if (selectedMinicons.length === 0) {
      setSelectedMinicons([item]);
      setComment('');
      return;
    }
    void submitMinicons([selectedMinicons[0], item]);
  };
  const startDoubleMinicon = (item: MobileMiniconItem) => {
    setDoubleMode(true);
    setSelectedMinicons([item]);
    setComment('');
  };
  const toggleMiniconPicker = () => {
    if (!miniconOpen) Keyboard.dismiss();
    setMiniconOpen((open) => !open);
  };
  const performDeletePost = () => void mutateMobileApi<MobileCommunityActionDto>(path, 'DELETE')
    .then(async () => {
      await invalidateApiCache('/api/mobile/v1/community/posts');
      await invalidateApiCache('/api/mobile/v1/home');
      showToast(copyText('게시글 삭제 완료'), 'success');
      router.replace(basePath as never);
    })
    .catch((caught) => showToast(caught instanceof Error ? caught.message : copyText('게시글을 삭제하지 못했습니다.'), 'error'));
  const deletePost = () => {
    if (Platform.OS === 'web') {
      if (window.confirm(copyText('이 게시글을 삭제할까요?'))) performDeletePost();
      return;
    }
    Alert.alert(copyText('게시글 삭제'), copyText('이 게시글을 삭제할까요?'), [
      { style: 'cancel', text: copyText('취소') },
      { style: 'destructive', text: copyText('삭제'), onPress: performDeletePost },
    ]);
  };

  if ((authLoading || loading) && !data) return <CommunityPostLoadingState headerTitle={team?.shortName ?? 'LCK'} onClose={() => router.replace(basePath as never)} />;
  if (error && !data) return <FocusState><ErrorState onRetry={refresh} title={error} /></FocusState>;
  if (!data) return <FocusState><ErrorState onRetry={refresh} /></FocusState>;

  const title = data.isBlinded ? (data.blindedSource === 'ai' ? copyText('정화봇이 숨긴 게시글입니다.') : copyText('블라인드된 게시글입니다.')) : data.title;
  const renderThread = (item: MobileCommunityComment, depth: number): React.ReactNode => {
    const children = depth < MAX_COMMENT_REPLY_DEPTH ? replies.get(item.id) ?? [] : [];
    const expanded = !collapsedReplies.has(item.id);
    const stemLeft = depth === 0 ? 18 : 12;
    return (
      <>
        <CommentItem
          accent={accent}
          best={depth === 0 && item.isBest}
          comment={item}
          continued={children.length > 0}
          onDelete={refreshCommunityData}
          onReact={react}
          onReply={depth < MAX_COMMENT_REPLY_DEPTH ? setReplyTo : undefined}
          onReport={startReport}
          reply={depth > 0}
        />
        {children.length > 0 ? (
          <>
            {expanded ? children.map(child => (
              <View key={child.id} style={styles.replyThreadRow}>
                <View style={[styles.replyThreadStem, { backgroundColor: theme.border, left: stemLeft }]} />
                <View style={[styles.replyThreadElbow, { borderColor: theme.border, left: stemLeft, width: depth === 0 ? 30 : 20 }]} />
                <View style={[styles.replyThreadContent, { marginLeft: depth === 0 ? 48 : 32 }]}>
                  {renderThread(child, depth + 1)}
                </View>
              </View>
            )) : null}
            <View style={styles.threadToggleRow}>
              <View style={[styles.threadConnection, { borderColor: theme.border, left: stemLeft }]} />
              <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => toggleReplies(item.id)} style={[styles.threadToggleButton, { left: stemLeft + 18 }]}>
                <Text style={{ color: theme.text, ...fonts.medium, fontSize: 14, lineHeight: 20 }}>{expanded ? copyText("답글 숨기기") : copyText("답글 {0}개", [children.length])}</Text>
                {expanded ? <ChevronUp color={theme.text} size={18} strokeWidth={2} /> : <ChevronDown color={theme.text} size={18} strokeWidth={2} />}
              </Pressable>
            </View>
          </>
        ) : null}
      </>
    );
  };
  return (
    <KeyboardAwareView style={[styles.root, { backgroundColor: theme.pageBackground }]}>
      {({ bottomInset }) => <View style={styles.root}>
        <View style={[styles.safeTop, { backgroundColor: theme.pageBackground, height: insets.top }]} />
        <View style={[styles.header, { borderBottomColor: theme.divider, marginTop: insets.top }]}>
          <Pressable accessibilityLabel={copyText("게시글 닫기")} onPress={() => router.replace(basePath as never)} style={styles.headerButton}><X color={theme.text} size={22} strokeWidth={1.8} /></Pressable>
          <Text numberOfLines={1} style={[styles.headerTitle, { color: theme.ink, ...fonts.display }]}>{team?.shortName ?? 'LCK'}</Text>
          {data.permissions.canEdit || data.permissions.canDelete ? <Pressable accessibilityLabel={copyText("게시글 관리")} onPress={() => setOwnerMenuOpen(true)} style={styles.headerButton}><Ellipsis color={theme.text} size={21} strokeWidth={2} /></Pressable> : <View style={styles.headerButton} />}
        </View>
        {pullIndicator}
        {Platform.OS === 'web' && refreshControl.props.refreshing ? <View pointerEvents="none" style={{ position: 'absolute', top: insets.top + 64, alignSelf: 'center', zIndex: 40, padding: 8, borderRadius: 20, backgroundColor: theme.surface }}><ActivityIndicator accessibilityLabel={copyText("새로고침 중")} color={accent} size="small" /></View> : null}
        <ScrollView removeClippedSubviews={false} onScroll={event => { onPullScroll(event); notifyAdViewportChanged(); }} onContentSizeChange={notifyAdViewportChanged} scrollEventThrottle={16} refreshControl={refreshControl} alwaysBounceVertical contentContainerStyle={{ paddingBottom: 56 + bottomInset }} keyboardShouldPersistTaps="handled" ref={scrollRef} showsVerticalScrollIndicator={false}>
        <ContentBanner placement="post-top" enabled={!data.isBlinded} suspended={ownerMenuOpen || Boolean(reportTarget) || miniconOpen} style={styles.topAd} />
        <View style={[styles.article, { backgroundColor: theme.surface, borderTopColor: theme.border }]}>
          <View style={styles.postHeader}>
            <Text accessibilityRole="header" style={[minionType('post-title', fonts, width), { color: data.isBlinded ? theme.muted : theme.ink }, data.isBlinded && fonts.medium]}>{title}</Text>
            <View style={[styles.authorRow, data.author.id ? styles.memberAuthorRow : null]}><CommunityAuthor author={data.author} evidence={{ target: 'post', targetId: data.id }} onBlocked={() => router.replace(basePath as never)} variant="detail" detailMeta={<View style={styles.detailMeta}><Text style={{ color: theme.muted, ...fonts.regular, fontSize: 13 }}>{formatCommunityDate(data.createdAt, locale)}</Text><Text style={{ color: theme.muted, fontSize: 13 }}>·</Text><Eye color={theme.muted} size={13} /><Text style={{ color: theme.muted, ...fonts.regular, fontSize: 13 }}>{data.viewCount.toLocaleString('ko-KR')}</Text></View>} /></View>
          </View>
          <View style={[styles.divider, { backgroundColor: theme.divider }]} />
          <View style={styles.body}>
            {data.isBlinded && !revealed ? <Pressable onPress={() => setRevealed(true)} style={[styles.blinded, { backgroundColor: theme.surfaceMuted }]}>{data.blindedSource === 'ai' ? <Image accessibilityLabel="" contentFit="contain" source={require('@/assets/characters/pen-warning-blocked-red.png')} style={styles.blindedCharacter} /> : <EyeOff color={theme.muted} size={28} strokeWidth={1.6} />}<Text style={{ color: theme.ink, ...fonts.bold, fontSize: 15 }}>{title}</Text><Text style={{ color: theme.muted, ...fonts.regular, fontSize: 14 }}>{copyText("내용을 보려면 눌러주세요.")}</Text></Pressable> : <CommunityPostContent document={data.content} />}
          </View>
          <View style={[styles.postActions, { borderColor: theme.divider }]}>
            <ReactionButtons key={`${data.id}:${session?.user.id ?? 'guest'}`} accent={accent} item={data} onReact={react} target="post" />
            {data.permissions.canReport ? <Pressable onPress={() => startReport('post', data.id)} style={[styles.report, { backgroundColor: theme.surface, borderColor: theme.border }]}><Flag color={theme.muted} size={15} strokeWidth={1.8} /><Text style={{ color: theme.muted, ...fonts.medium, fontSize: 13, lineHeight: 19.5 }}>{copyText("리폿")}</Text></Pressable> : null}
          </View>
          <View style={styles.commentTitle}><Text style={{ color: theme.ink, ...fonts.bold, fontSize: 15, lineHeight: 22.5 }}>{copyText("댓글")}</Text><Text style={{ color: accent, ...fonts.medium, fontSize: 13, lineHeight: 19.5 }}>{data.commentCount}</Text></View>
          <View style={styles.comments}>{orderedRoots.map((item, index) => {
            const firstRegular = !item.isBest && index > 0 && orderedRoots[index - 1]?.isBest;
            return (
              <View key={item.id} style={[styles.commentThread, firstRegular ? { borderTopColor: theme.border, borderTopWidth: 1, paddingTop: 20 } : null]}>
                {renderThread(item, 0)}
              </View>
            );
          })}</View>
        </View>
        </ScrollView>
        {miniconOpen ? <MiniconPicker bottom={64 + bottomInset} doubleMode={doubleMode} onDoubleModeChange={(enabled) => { setDoubleMode(enabled); setSelectedMinicons([]); }} onSelect={selectMinicon} onStartDouble={startDoubleMinicon} packs={data.miniconPacks} selectedIds={selectedMinicons.map((item) => item.id)} /> : null}
        <View style={[styles.commentDock, { backgroundColor: theme.pageBackground, borderTopColor: theme.divider, paddingBottom: 8 + bottomInset }]}>
        {replyTo ? <View style={styles.replying}><Text numberOfLines={1} style={{ color: theme.muted, flex: 1, ...fonts.medium, fontSize: 13 }}>{displayAuthor(replyTo.author)}{copyText("님에게 답글")}</Text><Pressable onPress={() => setReplyTo(null)}><X color={theme.muted} size={16} /></Pressable></View> : null}
        <View style={styles.commentComposer}>
          <View style={[styles.commentInputWrap, { backgroundColor: theme.surfaceMuted }]}>
            {selectedMinicons[0] ? <View style={styles.selectedPreview}><Image accessibilityLabel={copyText("{0} 미니콘", [selectedMinicons[0].name])} contentFit="cover" source={{ uri: resolveApiAssetUrl(selectedMinicons[0].imageUrl) ?? selectedMinicons[0].imageUrl }} style={styles.selectedPreviewImage} /><Pressable accessibilityLabel={copyText("선택한 미니콘 취소")} onPress={() => setSelectedMinicons([])} style={[styles.selectedPreviewClose, { backgroundColor: theme.ink }]}><X color={theme.surface} size={13} strokeWidth={2} /></Pressable></View> : <TextInput maxLength={COMMENT_MAX_LENGTH} multiline numberOfLines={1} onChangeText={setComment} placeholder={copyText("댓글을 입력해 주세요.")} placeholderTextColor={theme.muted} style={[styles.commentInput, { color: theme.text, ...fonts.regular }]} value={comment} />}
            <Pressable accessibilityLabel={copyText("미니콘 선택")} accessibilityState={{ expanded: miniconOpen }} onPress={toggleMiniconPicker} style={styles.miniconButton}><Sticker color={miniconOpen || selectedMinicons.length > 0 ? accent : theme.muted} size={19} strokeWidth={1.7} /></Pressable>
          </View>
          <Pressable accessibilityLabel={submitting ? copyText("댓글 등록 중") : copyText("댓글 등록")} disabled={!comment.trim() || selectedMinicons.length > 0 || submitting} onPress={() => void submitComment()} style={styles.send}>{submitting ? <ActivityIndicator color={accent} size="small" /> : <SendHorizontal color={comment.trim() && selectedMinicons.length === 0 ? accent : theme.muted} size={22} strokeWidth={2} />}</Pressable>
        </View>
        </View>
        <BottomSheet onClose={() => setOwnerMenuOpen(false)} open={ownerMenuOpen} title={copyText("게시글 관리")}>
          {data.permissions.canEdit ? <OwnerAction label={copyText("수정")} onPress={() => { setOwnerMenuOpen(false); router.push(`${basePath}/post/${data.id}/edit` as never); }} /> : null}
          {data.permissions.canDelete ? <OwnerAction destructive label={copyText("삭제")} onPress={() => { setOwnerMenuOpen(false); deletePost(); }} /> : null}
        </BottomSheet>
        <BottomSheet onClose={() => { if (!reportPending) setReportTarget(null); }} open={Boolean(reportTarget)} scrollable title={copyText("{0} 리폿", [copyText(reportTarget?.target === 'post' ? '게시글' : '댓글')])}>
          <Text style={{ color: theme.text, ...fonts.regular, fontSize: 14, lineHeight: 21 }}>{copyText("리폿 사유를 입력해주세요. 운영자가 해당 내용을 확인합니다.")}</Text>
          <TextInput maxLength={1000} multiline onChangeText={setReportReason} placeholder={copyText("리폿 사유")} placeholderTextColor={theme.muted} style={[styles.reasonInput, { borderColor: theme.border, color: theme.text, ...fonts.regular }]} textAlignVertical="top" value={reportReason} />
          <Pressable disabled={!reportReason.trim() || reportPending} onPress={() => void submitReport()} style={[styles.reportSubmit, { backgroundColor: reportReason.trim() && !reportPending ? '#dc2626' : theme.border }]}><Text style={{ color: '#fff', ...fonts.medium, fontSize: 14 }}>{reportPending ? copyText("접수 중") : copyText("리폿하기")}</Text></Pressable>
        </BottomSheet>
      </View>}
    </KeyboardAwareView>
  );
}

function FocusState({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets(); const { theme } = useMinionTheme();
  return <View style={[styles.focusState, { backgroundColor: theme.pageBackground, paddingTop: insets.top }]}>{children}</View>;
}

function CommunityPostLoadingState({ headerTitle, onClose }: { headerTitle: string; onClose: () => void }) {
  const copyText = useCopy();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { bottomInset } = useKeyboardLayout();
  const { fonts, theme } = useMinionTheme();
  return (
    <View style={[styles.root, { backgroundColor: theme.pageBackground }]}>
      <View style={[styles.safeTop, { backgroundColor: theme.pageBackground, height: insets.top }]} />
      <View style={[styles.header, { borderBottomColor: theme.divider, marginTop: insets.top }]}>
        <Pressable accessibilityLabel={copyText("게시글 닫기")} onPress={onClose} style={styles.headerButton}><X color={theme.text} size={22} strokeWidth={1.8} /></Pressable>
        <Text style={[styles.headerTitle, { color: theme.ink, ...fonts.display }]}>{headerTitle}</Text>
        <View style={styles.headerButton} />
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: 56 + bottomInset }} showsVerticalScrollIndicator={false}>
        <Bone height={60} radius={0} width="100%" />
        <View style={[styles.article, { backgroundColor: theme.surface, borderTopColor: theme.border }]}>
          <View style={styles.postHeader}>
            <Bone height={minionType('post-title', fonts, width).lineHeight} width="75%" />
            <View style={[styles.authorRow, styles.loadingAuthor]}><Bone height={36} radius={18} width={36} /><View style={styles.loadingAuthorCopy}><Bone height={13} width={112} /><View style={styles.loadingMeta}><Bone height={13} width={80} /><Bone height={13} width={48} /></View></View></View>
          </View>
          <View style={[styles.divider, { backgroundColor: theme.divider }]} />
          <View style={[styles.body, styles.loadingBody]}><Bone height={16} width="100%" /><Bone height={16} width="91.67%" /><Bone height={16} width="80%" /><Bone height={16} width="66.67%" /></View>
          <View style={[styles.postActions, { borderColor: theme.divider }]}><View style={styles.reactions}><Bone height={36} radius={8} width={82} /><Bone height={36} radius={8} width={88} /></View><Bone height={36} radius={8} width={67} /></View>
          <View style={styles.commentTitle}><Bone height={23} width={36} /><Bone height={20} width={16} /></View>
          <View style={styles.comments}>{Array.from({ length: 4 }, (_, index) => <View key={index} style={[styles.loadingComment, index > 0 ? { borderTopColor: theme.border, borderTopWidth: 1 } : null]}><View style={styles.loadingCommentTop}><Bone height={32} radius={16} width={32} /><Bone height={14} width={96} /><Bone height={13} width={56} /><View style={styles.loadingCommentReactions}><Bone height={14} width={48} /><Bone height={14} width={56} /></View></View><Bone height={15} width={index % 2 === 0 ? '80%' : '60%'} /><View style={styles.loadingLinks}><Bone height={13} width={48} /><Bone height={13} width={32} /></View></View>)}</View>
        </View>
      </ScrollView>
      <View style={[styles.commentDock, { backgroundColor: theme.pageBackground, borderTopColor: theme.divider, paddingBottom: 8 + bottomInset }]}><View style={styles.commentComposer}><View style={{ flex: 1 }}><Bone height={40} radius={20} width="100%" /></View><Bone height={36} radius={18} width={36} /></View></View>
    </View>
  );
}

function Bone({ height, radius = 5, width }: { height: number; radius?: number; width: number | `${number}%` }) {
  const { theme } = useMinionTheme();
  return <View style={{ backgroundColor: theme.surfaceMuted, borderRadius: radius, flexShrink: 0, height, width }} />;
}

type ReactToCommunity = (target: 'post' | 'comment', targetId: string, kind: 'honor' | 'dislike') => Promise<MobileCommunityReactionDto>;

function ReactionButtons({ accent, item, onReact, target, small = false }: { accent: string; item: { id: string; reaction: MobileCommunityReactionDto['state']; likeCount: number; dislikeCount: number }; onReact: ReactToCommunity; target: 'post' | 'comment'; small?: boolean }) {
  const copyText = useCopy();
  const { showToast } = useMinionTheme();
  const source = `${target}:${item.id}:${item.reaction}:${item.likeCount}:${item.dislikeCount}`;
  const incoming = { state: item.reaction, honorCount: item.likeCount, dislikeCount: item.dislikeCount };
  const [local, setLocal] = useState({ source, value: incoming });
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);
  // Keep the immediate result until refreshed server data actually changes.
  if (!pending && local.source !== source) setLocal({ source, value: incoming });
  const value = pending || local.source === source ? local.value : incoming;

  const press = async (kind: 'honor' | 'dislike') => {
    if (inFlight.current) return;
    inFlight.current = true;
    const previous = value;
    const next = previous.state === kind ? null : kind;
    setLocal({ source, value: {
      state: next,
      honorCount: Math.max(0, previous.honorCount + Number(next === 'honor') - Number(previous.state === 'honor')),
      dislikeCount: Math.max(0, previous.dislikeCount + Number(next === 'dislike') - Number(previous.state === 'dislike')),
    } });
    setPending(true);
    try {
      const result = await onReact(target, item.id, kind);
      setLocal({ source, value: result });
    } catch (caught) {
      setLocal({ source, value: previous });
      showToast(caught instanceof Error ? caught.message : copyText('잠시 후 다시 시도해주세요.'), 'error');
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  };

  return <View style={small ? styles.commentReactions : styles.reactions}>
    <ReactionButton accent={accent} active={value.state === 'honor'} count={value.honorCount} disabled={pending} icon="honor" label={copyText("명예")} onPress={() => void press('honor')} small={small} />
    <ReactionButton accent={accent} active={value.state === 'dislike'} count={value.dislikeCount} disabled={pending} icon="dislike" label={copyText("비추천")} onPress={() => void press('dislike')} small={small} />
  </View>;
}

function ReactionButton({ accent, active, count, disabled, icon, label, onPress, small = false }: { accent?: string; active: boolean; count: number; disabled: boolean; icon: 'honor' | 'dislike'; label: string; onPress: () => void; small?: boolean }) {
  const copyText = useCopy();
  const { fonts, theme } = useMinionTheme(); const Icon = icon === 'honor' ? ThumbsUp : ThumbsDown;
  const activeColor = accent ?? theme.accent;
  return <Pressable accessibilityLabel={`${label} ${count}`} accessibilityRole="button" accessibilityState={{ disabled, selected: active }} disabled={disabled} onPress={onPress} style={[small ? styles.smallReaction : styles.reaction, small ? null : { borderColor: theme.border }]}><Icon color={active ? activeColor : small ? theme.muted : theme.text} size={16} strokeWidth={1.8} />{small ? <Text style={{ color: active ? activeColor : theme.muted, ...fonts.medium, fontSize: 12, lineHeight: 18 }}>{count}</Text> : <Text style={{ color: active ? activeColor : theme.text, ...fonts.medium, fontSize: 13, lineHeight: 19.5 }}>{copyText(label)} {count}</Text>}</Pressable>;
}

function CommentAvatar({ author, reply }: { author: MobileCommunityAuthor; reply: boolean }) {
  const name = displayAuthor(author);
  return author.id ? <RankAvatar fallback={name} profileImageUrl={author.profileImage?.url} size={reply ? 'reply' : 'detail'} tier={author.tier} /> : <GuestAvatar size={reply ? 'reply' : 'detail'} />;
}

function CommentItem({ accent, best = false, comment, continued = false, onDelete, onReact, onReply, onReport, reply = false }: { accent: string; best?: boolean; comment: MobileCommunityComment; continued?: boolean; onDelete: () => void; onReact: ReactToCommunity; onReply?: (comment: MobileCommunityComment) => void; onReport: (target: 'comment', id: string) => void; reply?: boolean }) {
  const locale = useLocale();
  const copyText = useCopy();
  const { fonts, showToast, theme } = useMinionTheme(); const [editing, setEditing] = useState(false); const [content, setContent] = useState(typeof comment.content === 'string' ? comment.content : ''); const [busy, setBusy] = useState(false);
  const save = async () => { setBusy(true); try { const result = await mutateMobileApi<MobileCommunityCommentMutationDto>(`/api/mobile/v1/community/comments/${comment.id}`, 'PATCH', { content }); showToast(result.message, 'success'); setEditing(false); onDelete(); } catch (caught) { showToast(caught instanceof Error ? caught.message : copyText('댓글을 수정하지 못했습니다. 다시 시도해 주세요.'), 'error'); } finally { setBusy(false); } };
  const remove = () => Alert.alert(copyText('댓글 삭제'), copyText('이 댓글을 삭제할까요?'), [{ text: copyText('취소'), style: 'cancel' }, { text: copyText('삭제'), style: 'destructive', onPress: () => void mutateMobileApi<MobileCommunityActionDto>(`/api/mobile/v1/community/comments/${comment.id}`, 'DELETE').then((result) => { showToast(result.message, 'success'); onDelete(); }).catch((caught) => showToast(caught instanceof Error ? caught.message : copyText('댓글을 삭제하지 못했습니다. 다시 시도해 주세요.'), 'error')) }]);
  return (
    <View style={styles.commentItem}>
      {continued ? <View style={[styles.commentContinuation, { backgroundColor: theme.border }, reply ? { left: 12 } : null]} /> : null}
      <CommunityAuthor author={comment.author} customTrigger={<CommentAvatar author={comment.author} reply={reply} />} evidence={{ target: 'comment', targetId: comment.id }} onBlocked={onDelete} />
      <View style={styles.commentInner}>
        <View style={styles.commentTop}>
          {best ? <View style={{ backgroundColor: theme.accent, borderRadius: 999, flexShrink: 0, justifyContent: 'center', minHeight: 20, paddingHorizontal: 6, paddingVertical: 2 }}><Text style={{ color: '#071a11', ...fonts.medium, fontSize: 13, lineHeight: 16 }}>BEST</Text></View> : null}
          <View style={styles.commentAuthor}><CommunityAuthor author={comment.author} evidence={{ target: 'comment', targetId: comment.id }} hideAvatar onBlocked={onDelete} /></View>
          <Text style={{ color: theme.muted, ...fonts.regular, fontSize: 12, lineHeight: 18 }}>{formatCommunityDate(comment.createdAt, locale)}</Text>
          {!comment.isDeleted && comment.permissions.canDelete ? (
            <Pressable accessibilityLabel={copyText("댓글 삭제")} onPress={remove} style={styles.commentMenu}><Trash2 color="#ef4444" size={17} strokeWidth={1.8} /></Pressable>
          ) : !comment.isDeleted && comment.permissions.canReport ? (
            <Pressable accessibilityLabel={copyText("리폿")} onPress={() => onReport('comment', comment.id)} style={styles.commentMenu}><Flag color={theme.muted} size={17} strokeWidth={1.8} /></Pressable>
          ) : null}
        </View>
        {comment.isDeleted ? (
          <Text style={[styles.commentBody, { color: theme.muted, ...fonts.regular, fontSize: 14 }]}>{copyText("삭제된 댓글입니다.")}</Text>
        ) : editing ? (
          <View style={[styles.editBox, { borderColor: theme.border }]}>
            <TextInput maxLength={COMMENT_MAX_LENGTH} multiline onChangeText={setContent} style={{ color: theme.text, ...fonts.regular, fontSize: 15, lineHeight: 24.75, minHeight: 72 }} value={content} />
            <View style={styles.editActions}><Pressable onPress={() => setEditing(false)}><Text style={{ color: theme.muted, ...fonts.medium, fontSize: 13 }}>{copyText("취소")}</Text></Pressable><Pressable disabled={!content.trim() || busy} onPress={() => void save()}><Text style={{ color: accent, ...fonts.medium, fontSize: 13 }}>{busy ? copyText("저장 중") : copyText("저장")}</Text></Pressable></View>
          </View>
        ) : comment.isBlinded ? (
          <View style={[styles.blindedComment, { backgroundColor: theme.surfaceMuted }]}>
            {comment.blindedSource === 'ai' ? <Image accessibilityLabel="" contentFit="contain" source={require('@/assets/characters/pen-warning-blocked-red.png')} style={styles.blindedCommentCharacter} /> : <EyeOff color={theme.muted} size={14} strokeWidth={1.8} />}
            <Text style={[styles.commentBody, { color: theme.muted, ...fonts.regular }]}>{copyText("블라인드된 댓글입니다.")}</Text>
          </View>
        ) : comment.contentKind === 'minicon' ? (
          comment.minicons.length > 0 ? <View accessibilityLabel={copyText("{0} 미니콘", [comment.minicons.map((minicon) => minicon.name).join(', ')])} style={styles.miniconComment}>{comment.minicons.map((minicon) => <Image accessibilityLabel="" contentFit="cover" key={minicon.id} source={{ uri: resolveApiAssetUrl(minicon.imageUrl) ?? minicon.imageUrl }} style={styles.miniconCommentImage} />)}</View> : <View style={[styles.unavailableMinicon, { backgroundColor: theme.surfaceMuted, borderColor: theme.border }]}><Text style={{ color: theme.muted, ...fonts.regular, fontSize: 13, lineHeight: 20, textAlign: 'center' }}>{copyText("사용할 수 없는 미니콘")}</Text></View>
        ) : (
          <Text style={[styles.commentBody, { color: theme.text, ...fonts.regular }]}>{String(comment.content)}</Text>
        )}
        <View style={styles.commentLinks}>
          <ReactionButtons accent={accent} item={comment} onReact={onReact} small target="comment" />
          {!comment.isDeleted && onReply ? <Pressable accessibilityRole="button" onPress={() => onReply(comment)}><Text style={commentLinkText(theme.muted, fonts.medium)}>{copyText("답글")}</Text></Pressable> : null}
          {comment.permissions.canEdit && !comment.isDeleted ? <Pressable onPress={() => setEditing(true)}><Text style={commentLinkText(theme.muted, fonts.medium)}>{copyText("수정")}</Text></Pressable> : null}
        </View>
      </View>
    </View>
  );
}

function commentLinkText(color: string, font: TextStyle) {
  return { color, ...font, fontSize: 13, lineHeight: 19.5 } as const;
}

function OwnerAction({ destructive = false, label, onPress }: { destructive?: boolean; label: string; onPress: () => void }) {
  const copyText = useCopy(); const { fonts, theme } = useMinionTheme(); return <Pressable onPress={onPress} style={styles.ownerAction}><Text style={{ color: destructive ? '#ef4444' : theme.text, ...fonts.bold, fontSize: 15 }}>{copyText(label)}</Text></Pressable>; }

const styles = StyleSheet.create({
  topAd: { marginVertical: 0 },
  postHeader: { paddingBottom: 20, paddingHorizontal: 14, paddingTop: 16 },
  authorRow: { alignItems: 'center', flexDirection: 'row', marginTop: 12 },
  memberAuthorRow: { alignItems: 'flex-start', minHeight: 42 },
  body: { minHeight: 180, paddingHorizontal: 14, paddingVertical: 24 },
  loadingAuthor: { gap: 10 },
  loadingBody: { gap: 10 },
  root: { flex: 1 }, safeTop: { left: 0, position: 'absolute', right: 0, top: 0 }, header: { alignItems: 'center', borderBottomWidth: 1, flexDirection: 'row', height: 48, paddingHorizontal: 12 }, headerButton: { alignItems: 'center', height: 44, justifyContent: 'center', width: 44 }, headerTitle: { flex: 1, fontSize: 16, lineHeight: 24, textAlign: 'center' }, ad: { alignItems: 'center', height: 60, justifyContent: 'center' }, adText: { fontSize: 13, letterSpacing: 2.2, lineHeight: 19.5 }, article: { borderTopWidth: 1, minHeight: 500 }, detailMeta: { alignItems: 'center', flexDirection: 'row', gap: 5 }, divider: { height: 1, marginHorizontal: 14 }, blinded: { alignItems: 'center', borderRadius: 12, gap: 7, justifyContent: 'center', minHeight: 150, padding: 20 }, blindedCharacter: { height: 112, width: 112 }, blindedComment: { alignItems: 'center', alignSelf: 'flex-start', borderRadius: 8, flexDirection: 'row', gap: 8, marginTop: 2, paddingHorizontal: 10, paddingVertical: 6 }, blindedCommentCharacter: { height: 32, width: 32 }, postActions: { alignItems: 'center', borderBottomWidth: 1, borderTopWidth: 1, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 16 }, reactions: { flexDirection: 'row', gap: 8 }, reaction: { alignItems: 'center', borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: 6, height: 36, paddingHorizontal: 12 }, smallReaction: { alignItems: 'center', borderRadius: 8, flexDirection: 'row', gap: 4, height: 32, justifyContent: 'center', paddingHorizontal: 8 }, report: { alignItems: 'center', borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: 6, height: 36, paddingHorizontal: 12 }, commentTitle: { alignItems: 'baseline', flexDirection: 'row', gap: 4, paddingHorizontal: 14, paddingVertical: 16 }, comments: { paddingHorizontal: 14 }, commentThread: { marginBottom: 16 }, bestThread: { borderRadius: 8, marginHorizontal: -8, paddingHorizontal: 8, paddingTop: 12 }, bestBadge: { borderRadius: 2, color: '#ffffff', fontSize: 12, lineHeight: 16, overflow: 'hidden', paddingHorizontal: 5 }, commentItem: { alignItems: 'flex-start', flexDirection: 'row', gap: 16, minHeight: 78 }, commentContinuation: { bottom: 0, left: 18, position: 'absolute', top: 40, width: 1 }, commentInner: { flex: 1, minWidth: 0, position: 'relative' }, commentTop: { alignItems: 'center', flexDirection: 'row', gap: 4, height: 20, paddingRight: 30 }, commentAuthor: { flexShrink: 1, minWidth: 0 }, commentMenu: { alignItems: 'center', height: 32, justifyContent: 'center', position: 'absolute', right: 0, top: -6, width: 32 }, commentReactions: { flexDirection: 'row', gap: 4 }, commentBody: { fontSize: 14, lineHeight: 20, marginTop: 2 }, miniconComment: { flexDirection: 'row', marginTop: 8 }, miniconCommentImage: { height: 100, width: 100 }, unavailableMinicon: { alignItems: 'center', borderRadius: 18, borderWidth: 1, height: 100, justifyContent: 'center', marginTop: 8, paddingHorizontal: 12, width: 100 }, commentLinks: { alignItems: 'center', flexDirection: 'row', gap: 8, height: 32, marginLeft: -8, marginTop: 4 }, threadToggleRow: { height: 52, position: 'relative' }, threadConnection: { borderBottomLeftRadius: 16, borderBottomWidth: 1, borderLeftWidth: 1, height: 30, left: 18, position: 'absolute', top: 0, width: 18 }, threadToggleButton: { alignItems: 'center', borderRadius: 20, flexDirection: 'row', gap: 6, height: 40, left: 36, paddingHorizontal: 16, position: 'absolute', top: 12 }, replyThreadRow: { minHeight: 90, position: 'relative' }, replyThreadStem: { bottom: 0, left: 18, position: 'absolute', top: 0, width: 1 }, replyThreadElbow: { borderBottomLeftRadius: 16, borderBottomWidth: 1, borderLeftWidth: 1, height: 24, left: 18, position: 'absolute', top: 0, width: 30 }, replyThreadContent: { marginLeft: 48, paddingTop: 12 }, editBox: { borderRadius: 8, borderWidth: 1, marginTop: 4, padding: 10 }, editActions: { alignItems: 'center', flexDirection: 'row', gap: 18, justifyContent: 'flex-end', marginTop: 7 }, reasonInput: { borderRadius: 10, borderWidth: 1, fontSize: 14, lineHeight: 21, marginTop: 14, minHeight: 112, padding: 12 }, reportSubmit: { alignItems: 'center', borderRadius: 8, height: 40, justifyContent: 'center', marginTop: 12, paddingHorizontal: 16 }, commentDock: { borderTopWidth: 1, bottom: 0, left: 0, paddingHorizontal: 10, paddingTop: 8, position: 'absolute', right: 0 }, replying: { alignItems: 'center', flexDirection: 'row', paddingBottom: 6, paddingHorizontal: 8 }, commentComposer: { alignItems: 'center', flexDirection: 'row', gap: 6, minHeight: 40 }, commentInputWrap: { alignItems: 'center', borderRadius: 20, flex: 1, flexDirection: 'row', minHeight: 40, paddingHorizontal: 14, paddingVertical: 6 }, commentInput: { flex: 1, fontSize: 14, lineHeight: Platform.OS === 'ios' ? undefined : 24, maxHeight: 80, minHeight: Platform.OS === 'ios' ? undefined : 24, paddingVertical: 0 }, miniconButton: { alignItems: 'center', height: 28, justifyContent: 'center', width: 28 }, selectedPreview: { height: 40, marginVertical: -6, position: 'relative', width: 40 }, selectedPreviewImage: { height: 40, width: 40 }, selectedPreviewClose: { alignItems: 'center', borderRadius: 999, height: 20, justifyContent: 'center', position: 'absolute', right: -6, top: -6, width: 20 }, send: { alignItems: 'center', height: 36, justifyContent: 'center', width: 36 }, ownerAction: { justifyContent: 'center', minHeight: 48, paddingHorizontal: 14 }, focusState: { alignItems: 'center', flex: 1, justifyContent: 'center' }, loadingAuthorCopy: { flex: 1, gap: 6 }, loadingMeta: { flexDirection: 'row', gap: 6 }, loadingComment: { gap: 8, paddingVertical: 14 }, loadingCommentTop: { alignItems: 'center', flexDirection: 'row', gap: 8 }, loadingCommentReactions: { flexDirection: 'row', gap: 12, marginLeft: 'auto' }, loadingLinks: { flexDirection: 'row', gap: 12 },
});
