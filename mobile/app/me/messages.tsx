import { useLocale } from 'use-intl';
import { useCopy } from "@/lib/i18n";
import { useIsFocused } from '@react-navigation/native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import Reply from 'lucide-react-native/icons/reply';
import Send from 'lucide-react-native/icons/send';
import Trash2 from 'lucide-react-native/icons/trash-2';
import UserRound from 'lucide-react-native/icons/user-round';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View, type FlatListProps, type ViewProps } from 'react-native';

import { KeyboardAwareView } from '@/components/keyboard-aware-view';
import { MinionDock } from '@/components/minion-dock';
import { MinionScreen } from '@/components/minion-screen';
import { minionType } from '@/constants/minion-design';
import { useMinionTheme } from '@/hooks/use-minion-theme';
import { useScreenQuery } from '@/hooks/use-screen-query';
import { MobileApiRequestError, mutateMobileApi } from '@/lib/api-client';
import { useAuth } from '@/providers/auth-provider';
import {
  DIRECT_MESSAGES_API_PATH,
  DIRECT_MESSAGE_MAX_LENGTH,
  DIRECT_MESSAGE_PAGE_SIZE,
  DIRECT_MESSAGE_POLL_MS,
  parseMailboxParams,
  type DirectMessage,
  type MessageBox,
  type MessageRecipient,
  type MobileMailbox,
} from '../../../packages/contracts/src/direct-messages';

const boxes = [{ key: 'inbox', label: '받은 쪽지' }, { key: 'sent', label: '보낸 쪽지' }] as const;
const viewabilityConfig = { itemVisiblePercentThreshold: 10 };

export default function MessagesRoute() {
  const router = useRouter();
  const { session, loading } = useAuth();
  const { box, page, to } = parseMailboxParams(useLocalSearchParams());
  useEffect(() => {
    if (loading || session) return;
    const next = to ? `/me/messages?to=${to}` : '/me/messages';
    router.replace({ pathname: '/login', params: { next } });
  }, [loading, router, session, to]);
  if (!session) return null;
  return <Mailbox key={`${session.user.id}:${box}:${page}:${to ?? ''}`} box={box} page={page} to={to} userId={session.user.id} />;
}

function Mailbox({ box, page, to, userId }: { box: MessageBox; page: number; to?: string; userId: string }) {
  const locale = useLocale();
  const copyText = useCopy();
  const router = useRouter();
  const { colorScheme, fonts, showToast, theme } = useMinionTheme();
  const { width } = useWindowDimensions();
  const focused = useIsFocused();
  const { data, error, loading, refresh, revalidate, refreshControl } = useScreenQuery<MobileMailbox>(
    `${DIRECT_MESSAGES_API_PATH}?box=${box}&page=${page}${to ? `&to=${to}` : ''}`,
    { cache: false, cacheScope: userId, cancelOnUnused: true },
  );
  const [draft, setDraft] = useState<MessageRecipient | null | undefined>();
  const recipient = draft === undefined ? data?.recipient : draft;
  const [body, setBody] = useState('');
  const [sendError, setSendError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const pendingAction = useRef(false);
  const active = useRef(false);
  const [scrollRequest, setScrollRequest] = useState<{ animated: boolean; y: number } | null>(null);
  const [visibleIds, setVisibleIds] = useState<string[]>([]);
  const readIds = useRef(new Set<string>());
  const onViewableItemsChanged = useCallback<NonNullable<FlatListProps<DirectMessage>['onViewableItemsChanged']>>(({ viewableItems }) => {
    setVisibleIds(viewableItems.map(({ item }: { item: DirectMessage }) => item.id));
  }, []);
  const onWebVisibilityChange = useCallback((id: string, visible: boolean) => {
    setVisibleIds((current) => {
      if (current.includes(id) === visible) return current;
      return visible ? [...current, id] : current.filter((item) => item !== id);
    });
  }, []);

  useFocusEffect(useCallback(() => {
    active.current = true;
    const timer = setInterval(() => {
      if (AppState.currentState === 'active' && !pendingAction.current) revalidate();
    }, DIRECT_MESSAGE_POLL_MS);
    return () => {
      active.current = false;
      clearInterval(timer);
    };
  }, [revalidate]));

  useEffect(() => {
    if (!focused || AppState.currentState !== 'active' || box !== 'inbox' || !data) return;
    const unread = data.messages.filter((message) => !message.read_at && visibleIds.includes(message.id) && !readIds.current.has(message.id));
    if (!unread.length) return;
    unread.forEach(({ id }) => readIds.current.add(id));
    void Promise.allSettled(unread.map(({ id }) => mutateMobileApi(DIRECT_MESSAGES_API_PATH, 'PATCH', { id, operation: 'read' }))).then((results) => {
      let failed = false;
      let updated = false;
      results.forEach((result, index) => {
        if (result.status === 'fulfilled') updated = true;
        else if (result.reason instanceof MobileApiRequestError && result.reason.status === 404) updated = true;
        else {
          failed = true;
          readIds.current.delete(unread[index].id);
        }
      });
      if (updated) refresh();
      if (failed) showToast('읽음 상태를 저장하지 못했습니다.', 'error');
    });
  }, [box, data, focused, refresh, showToast, visibleIds]);

  const openBox = (nextBox: MessageBox, nextPage = 1) => {
    Keyboard.dismiss();
    router.setParams({ box: nextBox, page: String(nextPage), to: '' });
  };
  const send = async () => {
    if (!recipient || !body.trim() || pendingAction.current) return;
    pendingAction.current = true;
    setPending(true);
    setSendError(null);
    try {
      await mutateMobileApi(DIRECT_MESSAGES_API_PATH, 'POST', { recipientId: recipient.id, body });
      setDraft(null);
      setBody('');
      showToast(copyText('쪽지를 보냈습니다.'), 'success');
      if (active.current) openBox('sent');
      refresh();
    } catch (caught) {
      setSendError(caught instanceof MobileApiRequestError ? caught.message : copyText('쪽지를 보내지 못했습니다. 다시 시도해주세요.'));
    } finally {
      pendingAction.current = false;
      setPending(false);
    }
  };
  const remove = async (id: string) => {
    if (pendingAction.current) return;
    pendingAction.current = true;
    setPending(true);
    try {
      await mutateMobileApi(DIRECT_MESSAGES_API_PATH, 'PATCH', { id, operation: 'delete' });
      refresh();
      showToast(copyText('내 쪽지함에서 삭제했습니다.'), 'success');
    } catch (caught) {
      showToast(caught instanceof MobileApiRequestError ? caught.message : copyText('쪽지를 삭제하지 못했습니다.'), 'error');
    } finally {
      pendingAction.current = false;
      setPending(false);
    }
  };
  const confirmDelete = (id: string) => {
    if (Platform.OS === 'web') {
      if (window.confirm(copyText('내 쪽지함에서 삭제할까요? 상대방의 쪽지는 유지됩니다.'))) void remove(id);
      return;
    }
    Alert.alert(copyText('쪽지 삭제'), copyText('내 쪽지함에서 삭제할까요? 상대방의 쪽지는 유지됩니다.'), [
      { text: copyText('취소'), style: 'cancel' },
      { text: copyText('삭제'), style: 'destructive', onPress: () => void remove(id) },
    ]);
  };
  const messages = data?.messages ?? [];
  const lastPage = Math.max(1, Math.ceil((data?.total ?? 0) / DIRECT_MESSAGE_PAGE_SIZE));
  const danger = colorScheme === 'dark' ? '#f87171' : '#ef4444';
  const text = { color: theme.ink, ...fonts.regular, fontSize: 16, lineHeight: 24 };
  const meta = { color: theme.muted, ...fonts.regular, fontSize: 13, lineHeight: 19.5 };
  const actionColor = colorScheme === 'dark' ? theme.accent : theme.ink;
  // The web blends 85% muted with 15% ink for the date on both row backgrounds.
  const dateColor = colorScheme === 'dark' ? '#9fa6b4' : '#65686e';

  return (
    <KeyboardAwareView style={styles.root}>
      {({ keyboardVisible }) => (
        <>
          <MinionScreen<DirectMessage>
            contentStyle={[styles.content, width >= 640 && styles.wideContent, messages.length > 0 && styles.beforeList]}
            refreshControl={refreshControl}
            scrollRequest={scrollRequest}
            virtualList={{
              accessibilityLabel: copyText('쪽지 목록'),
              data: messages,
              keyExtractor: (message) => message.id,
              onViewableItemsChanged: Platform.OS === 'web' ? undefined : onViewableItemsChanged,
              viewabilityConfig: Platform.OS === 'web' ? undefined : viewabilityConfig,
              rowGap: 0,
              renderItem: ({ item, index }) => {
                const person = box === 'inbox' ? item.sender : item.recipient;
                const personId = box === 'inbox' ? item.sender_id : item.recipient_id;
                const isUnread = box === 'inbox' && !item.read_at;
                const isLast = index === messages.length - 1;
                return (
                  <MessageRow
                    observe={isUnread}
                    id={item.id}
                    onVisibilityChange={onWebVisibilityChange}
                    style={[
                      styles.message,
                      index === 0 && styles.firstMessage,
                      isLast ? styles.lastMessage : { borderBottomWidth: 1, borderBottomColor: theme.border },
                      isUnread && { backgroundColor: theme.card },
                    ]}>
                    <View style={styles.messageHeading}>
                      <View style={styles.person}>
                        <Text accessibilityRole="header" style={[
                          { color: theme.ink },
                          styles.nickname,
                          width >= 640 ? [fonts.bold, styles.wideNickname] : fonts.medium,
                        ]}>{person?.nickname ?? copyText("알 수 없는 사용자")}</Text>
                        <Text style={[fonts.regular, styles.rowMeta, styles.date, { color: dateColor }]}>
                          {new Date(item.created_at).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Seoul' })}
                        </Text>
                        {isUnread ? <Text style={[fonts.medium, styles.rowMeta, { color: actionColor }]}>{copyText("안 읽음")}</Text> : null}
                      </View>
                      <View style={styles.actions}>
                        <Pressable accessibilityRole="button" accessibilityLabel={box === 'inbox' ? copyText("답장") : copyText("쪽지 보내기")} disabled={pending} onPress={() => {
                          setDraft({ id: personId, nickname: person?.nickname ?? copyText('사용자') });
                          setBody('');
                          setSendError(null);
                          setScrollRequest({ animated: true, y: 0 });
                        }} style={[styles.iconAction, pending && styles.disabled]}>
                          {box === 'inbox' ? <Reply color={actionColor} size={16} /> : <Send color={actionColor} size={16} />}
                        </Pressable>
                        <Pressable accessibilityRole="link" accessibilityLabel={copyText("프로필 보기")} onPress={() => router.push({ pathname: '/community/user/[userId]', params: { userId: personId } })} style={styles.iconAction}>
                          <UserRound color={theme.muted} size={16} />
                        </Pressable>
                        <Pressable accessibilityRole="button" accessibilityLabel={copyText("쪽지 삭제")} disabled={pending} onPress={() => confirmDelete(item.id)} style={[styles.iconAction, pending && styles.disabled]}>
                          <Trash2 color={danger} size={18} />
                        </Pressable>
                      </View>
                    </View>
                    <Text style={[text, minionType('reading-body', fonts, 'compact')]}>{item.body}</Text>
                  </MessageRow>
                );
              },
            }}
            listFooter={data && (lastPage > 1 || page > 1) ? (
              <View role="navigation" accessibilityLabel={copyText("쪽지 페이지")} style={styles.pagination}>
                {page > 1 ? <Pressable accessibilityRole="link" disabled={pending} onPress={() => openBox(box, page - 1)} style={styles.paginationLink}><Text style={[styles.controlText, fonts.medium, { color: theme.ink }]}>{copyText("이전")}</Text></Pressable> : null}
                <Text style={[styles.controlText, fonts.medium, { color: theme.muted }]}>{page} / {lastPage}</Text>
                {page < lastPage ? <Pressable accessibilityRole="link" disabled={pending} onPress={() => openBox(box, page + 1)} style={styles.paginationLink}><Text style={[styles.controlText, fonts.medium, { color: theme.ink }]}>{copyText("다음")}</Text></Pressable> : null}
              </View>
            ) : null}>
            <Text accessibilityRole="header" style={{ color: theme.ink, ...minionType('page', fonts) }}>{copyText("쪽지함")}</Text>
            <View accessibilityRole="tablist" accessibilityLabel={copyText("쪽지함")} style={[styles.tabs, { borderColor: theme.border }]}>
              {boxes.map(({ key, label }) => (
                <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: box === key }} disabled={pending} onPress={() => openBox(key)}
                  style={[styles.tab, { borderBottomColor: box === key ? theme.accent : 'transparent' }]}>
                  <Text style={{ color: box === key ? theme.ink : theme.muted, ...fonts.medium, fontSize: 16, lineHeight: 24 }}>
                    {copyText(label)}{key === 'inbox' && data?.unread ? ` (${data.unread})` : ''}
                  </Text>
                </Pressable>
              ))}
            </View>
            {to && data && !data.recipient ? <Text accessibilityRole="alert" style={[text, { color: theme.muted }]}>{copyText("쪽지를 보낼 수 없는 사용자입니다.")}</Text> : null}
            {recipient ? (
              <View style={[styles.compose, { backgroundColor: theme.card }]}>
                <Text style={[text, fonts.bold]}>{recipient.nickname}{copyText("님에게")}</Text>
                <TextInput
                  accessibilityLabel={copyText("쪽지 내용")}
                  autoFocus
                  editable={!pending}
                  maxLength={DIRECT_MESSAGE_MAX_LENGTH}
                  multiline
                  onChangeText={setBody}
                  placeholder={copyText("쪽지 내용을 입력해주세요.")}
                  placeholderTextColor={theme.muted}
                  style={[text, styles.input, { borderColor: theme.border }]}
                  textAlignVertical="top"
                  value={body}
                />
                {sendError ? <Text accessibilityRole="alert" style={[text, { color: danger }]}>{copyText(sendError)}</Text> : null}
                <View style={styles.composeFooter}>
                  <Text style={meta}>{body.length.toLocaleString('ko-KR')} / {DIRECT_MESSAGE_MAX_LENGTH.toLocaleString('ko-KR')}</Text>
                  <View style={styles.composeActions}>
                    <Pressable accessibilityRole="button" disabled={pending} onPress={() => {
                      Keyboard.dismiss();
                      setDraft(null);
                      setBody('');
                      setSendError(null);
                    }} style={[styles.button, { backgroundColor: theme.surfaceMuted }, pending && styles.disabled]}>
                      <Text style={[styles.controlText, fonts.medium, { color: theme.ink }]}>{copyText("취소")}</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" disabled={pending || !body.trim()} onPress={() => void send()} style={[styles.button, { backgroundColor: theme.accent }, (pending || !body.trim()) && styles.disabled]}>
                      <Text style={[styles.controlText, fonts.medium, { color: theme.accentForeground }]}>{pending ? copyText("보내는 중") : copyText("보내기")}</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            ) : null}
            {loading || error || !messages.length ? (
              <View style={styles.status}>
                <Text accessibilityRole={error ? 'alert' : undefined} accessibilityLiveRegion="polite" style={[text, { color: theme.muted, textAlign: 'center' }]}>
                  {loading ? copyText("쪽지를 불러오는 중입니다.") : error ? copyText("쪽지를 불러오지 못했습니다.") : box === 'inbox' ? copyText("받은 쪽지가 없습니다.") : copyText("보낸 쪽지가 없습니다.")}
                </Text>
                {error ? <Pressable accessibilityRole="button" onPress={refresh} style={[styles.button, { backgroundColor: theme.accent }]}><Text style={[styles.controlText, fonts.medium, { color: theme.accentForeground }]}>{copyText("다시 시도")}</Text></Pressable> : null}
              </View>
            ) : null}
          </MinionScreen>
          {keyboardVisible ? null : <MinionDock />}
        </>
      )}
    </KeyboardAwareView>
  );
}

function MessageRow({ observe, id, onVisibilityChange, ...props }: ViewProps & {
  observe: boolean;
  id: string;
  onVisibilityChange: (id: string, visible: boolean) => void;
}) {
  const row = useRef<View>(null);
  useEffect(() => {
    if (Platform.OS !== 'web' || !observe || !row.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      onVisibilityChange(id, entry.isIntersecting);
    }, { threshold: 0.1 });
    observer.observe(row.current as unknown as HTMLElement);
    return () => { observer.disconnect(); onVisibilityChange(id, false); };
  }, [id, observe, onVisibilityChange]);
  return <View ref={row} {...props} />;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { gap: 12, marginTop: 20 },
  wideContent: { marginTop: 32 },
  beforeList: { marginBottom: 12 },
  tabs: { borderBottomWidth: 1, flexDirection: 'row', gap: 20, height: 40 },
  tab: { borderBottomWidth: 3, justifyContent: 'center' },
  compose: { borderRadius: 12, gap: 12, padding: 16 },
  input: { borderRadius: 8, borderWidth: 1, height: 160, padding: 12 },
  composeFooter: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' },
  composeActions: { flexDirection: 'row', gap: 8 },
  button: { alignItems: 'center', borderRadius: 8, justifyContent: 'center', minHeight: 40, paddingHorizontal: 16 },
  controlText: { fontSize: 14, lineHeight: 21 },
  disabled: { opacity: 0.5 },
  message: { gap: 2, paddingHorizontal: 12, paddingVertical: 10 },
  firstMessage: { borderTopLeftRadius: 8, borderTopRightRadius: 8 },
  lastMessage: { borderBottomLeftRadius: 8, borderBottomRightRadius: 8 },
  messageHeading: { alignItems: 'center', flexDirection: 'row', gap: 8, justifyContent: 'space-between' },
  person: { alignItems: 'baseline', flexDirection: 'row', flexShrink: 1, flexWrap: 'wrap', minWidth: 0, columnGap: 8, rowGap: 2 },
  nickname: { fontSize: 14, lineHeight: 19.25, maxWidth: '100%' },
  wideNickname: { fontSize: 16, lineHeight: 22 },
  rowMeta: { fontSize: 13, lineHeight: 18, maxWidth: '100%' },
  date: { fontVariant: ['tabular-nums'] },
  actions: { flexDirection: 'row', flexShrink: 0 },
  iconAction: { alignItems: 'center', height: 40, justifyContent: 'center', width: 40 },
  status: { alignItems: 'center', gap: 16, paddingVertical: 48 },
  pagination: { alignItems: 'center', flexDirection: 'row', gap: 20, justifyContent: 'center', minHeight: 44, marginTop: 12 },
  paginationLink: { justifyContent: 'center', minHeight: 44 },
});
