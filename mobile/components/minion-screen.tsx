import { LanguagePicker } from '@/components/language-picker';
import { useCopy } from "@/lib/i18n";
import { Image } from 'expo-image';
import { useFocusEffect, usePathname, useRouter, type Href } from 'expo-router';
import Bell from 'lucide-react-native/icons/bell';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import Mail from 'lucide-react-native/icons/mail';
import Moon from 'lucide-react-native/icons/moon';
import Sun from 'lucide-react-native/icons/sun';
import { cloneElement, type PropsWithChildren, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  AppState,
  Easing,
  FlatList,
  type FlatListProps,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewProps,
  Pressable,
  Platform,
  ScrollView,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MinionFooter } from '@/components/minion-footer';
import { MinionBrandLogo } from '@/components/minion-brand-logo';
import { NotificationPanel } from '@/components/notifications/notification-panel';
import { RankAvatar } from '@/components/rank-avatar';
import { getMinionTeam, type MinionTeam } from '@/constants/teams';
import { useCachedQuery } from '@/hooks/use-cached-query';
import { useMinionTheme } from '@/hooks/use-minion-theme';
import { usePullRefreshIndicator } from '@/hooks/use-pull-refresh-indicator';
import { resolveApiAssetUrl } from '@/lib/api-client';
import { notifyAdViewportChanged } from '@/lib/ad-viewport';
import { shellBackRoute, shellItemActive, shellLocalItems } from '@/lib/shell-navigation';
import { fanAccentText } from '@/lib/fan-colors';
import { useAuth } from '@/providers/auth-provider';
import { useInAppNotifications } from '@/providers/in-app-notifications-provider';
import { DIRECT_MESSAGES_API_PATH, DIRECT_MESSAGE_POLL_MS } from '../../packages/contracts/src/direct-messages';

const HEADER_HEIGHT = 56;
const LOCAL_NAV_HEIGHT = 44;
const FAN_HEADER_TEAM_ORDER = ['fox', 'soop', 'dk', 'geng', 'drx', 'kt', 't1', 'ns', 'bro', 'hle'];
const FAN_DARK_LOGO_TEAMS = new Set(['dk', 'kt', 'drx', 'bro', 'fox']);
const fanHeaderTeams = FAN_HEADER_TEAM_ORDER.map((slug) => getMinionTeam(slug)).filter((team): team is MinionTeam => Boolean(team));

type MinionScreenProps<T> = PropsWithChildren<{
  listFooter?: ReactNode;
  refreshControl?: ScrollViewProps['refreshControl'];
  contentStyle?: StyleProp<ViewStyle>;
  onScrollYChange?: (y: number, headerVisible: boolean) => void;
  scrollRequest?: { animated: boolean; y: number } | null;
  stickyHeader?: ReactNode;
  stickyHeaderHeight?: number;
  stickyHeaderReserveSpace?: boolean;
  stickyHeaderVisible?: boolean;
  virtualList?: Pick<FlatListProps<T>, 'accessibilityLabel' | 'data' | 'renderItem' | 'keyExtractor' | 'initialNumToRender' | 'maxToRenderPerBatch' | 'onViewableItemsChanged' | 'viewabilityConfig'> & { rowGap: number };
}>;

export function MinionScreen<T>({
  listFooter,
  refreshControl,
  children,
  contentStyle,
  onScrollYChange,
  scrollRequest,
  stickyHeader,
  stickyHeaderHeight = 0,
  stickyHeaderReserveSpace = true,
  stickyHeaderVisible = true,
  virtualList,
}: MinionScreenProps<T>) {
  const copyText = useCopy();
  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colorScheme, fonts, isThemeChanging, theme, toggleTheme } = useMinionTheme();
  const { loading: authLoading, session, viewer } = useAuth();
  const { unreadCount } = useInAppNotifications();
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [teamSwitcherOpen, setTeamSwitcherOpen] = useState(false);
  const headerOffset = useRef(new Animated.Value(0)).current;
  const headerVisible = useRef(true);
  const lastScrollY = useRef(0);
  const scrollViewRef = useRef<ScrollView>(null);
  const listRef = useRef<FlatList<T>>(null);
  const fanMatch = pathname.match(/^\/fan\/([^/]+)/);
  const fanTeam = getMinionTeam(fanMatch?.[1]);
  const accent = fanTeam ? fanAccentText(fanTeam.primaryColor) : theme.accent;
  const backRoute = shellBackRoute(pathname);
  const headerHeight = backRoute ? 48 : HEADER_HEIGHT;
  const localItems = backRoute ? [] : shellLocalItems(pathname, Platform.OS);
  const localNavHeight = localItems.length > 0 ? LOCAL_NAV_HEIGHT : 0;
  const contentChromeOffset = insets.top + headerHeight + localNavHeight;
  const { onPullScroll, indicator: pullIndicator } = usePullRefreshIndicator(Boolean(refreshControl?.props.refreshing), contentChromeOffset + (stickyHeaderVisible ? stickyHeaderHeight : 0), accent);
  const screenRefreshControl = refreshControl ? cloneElement(refreshControl, { progressViewOffset: contentChromeOffset + (stickyHeaderVisible ? stickyHeaderHeight : 0) }) : undefined;
  const contentFlowOffset = stickyHeader && stickyHeaderReserveSpace ? stickyHeaderHeight : 16;
  const headerIconColor = colorScheme === 'dark' ? '#a7acb5' : '#62666d';
  const headerBorder = colorScheme === 'dark' ? theme.border : '#e8e8eb';

  const setHeaderVisible = (visible: boolean, animated = true) => {
    if (backRoute) return;
    if (headerVisible.current === visible && animated) return;
    headerVisible.current = visible;
    const toValue = visible ? 0 : -HEADER_HEIGHT;
    if (!animated) {
      headerOffset.setValue(toValue);
      return;
    }
    Animated.timing(headerOffset, {
      duration: 200,
      easing: Easing.bezier(0.4, 0, 0.2, 1),
      toValue,
      useNativeDriver: false,
    }).start();
  };

  useEffect(() => {
    lastScrollY.current = 0;
    headerVisible.current = true;
    headerOffset.setValue(0);
    scrollViewRef.current?.scrollTo({ animated: false, x: 0, y: 0 });
    listRef.current?.scrollToOffset({ animated: false, offset: 0 });
    setTeamSwitcherOpen(false);
  }, [headerOffset, pathname]);

  useEffect(() => {
    if (!scrollRequest) return;
    const frame = requestAnimationFrame(() => {
      scrollViewRef.current?.scrollTo({ animated: scrollRequest.animated, x: 0, y: scrollRequest.y });
      listRef.current?.scrollToOffset({ animated: scrollRequest.animated, offset: scrollRequest.y });
    });
    return () => cancelAnimationFrame(frame);
  }, [scrollRequest]);
  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    notifyAdViewportChanged();
    onPullScroll(event);
    const currentY = Math.max(0, event.nativeEvent.contentOffset.y);
    const delta = currentY - lastScrollY.current;
    if (currentY < 16) setHeaderVisible(true);
    else if (delta > 4) setHeaderVisible(false);
    else if (delta < -4) setHeaderVisible(true);
    lastScrollY.current = currentY;
    onScrollYChange?.(currentY, headerVisible.current);
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.pageBackground }]}>
      <View style={[styles.safeTop, { backgroundColor: theme.pageBackground, height: insets.top }]} />
      {teamSwitcherOpen ? <Pressable accessibilityLabel={copyText("팀 전환 메뉴 닫기")} onPress={() => setTeamSwitcherOpen(false)} style={styles.teamMenuBackdrop} /> : null}

      <Animated.View
        style={[
          styles.header,
          {
            backgroundColor: theme.pageBackground,
            borderBottomColor: headerBorder,
            height: headerHeight,
            top: insets.top,
            transform: [{ translateY: headerOffset }],
          },
        ]}>
        {backRoute ? <View style={styles.backHeader}>
          <Pressable accessibilityLabel={copyText("이전 화면")} accessibilityRole="button" onPress={() => router.canGoBack() ? router.back() : router.replace(backRoute.href as Href)} style={[styles.iconButton, styles.backButton]}><ChevronLeft color={theme.ink} size={22} /></Pressable>
          <Text numberOfLines={1} style={{ color: theme.ink, ...fonts.display, fontSize: 16, lineHeight: 24 }}>{copyText(backRoute.title)}</Text>
        </View> : <>
        <View style={[styles.brandArea, fanTeam ? styles.fanBrandArea : null]}>
          {!fanTeam ? <Pressable accessibilityLabel={copyText("MINION 메인으로 이동")} onPress={() => router.navigate('/')} style={[styles.brandButton, styles.brandButtonDefault]}><MinionBrandLogo /></Pressable> : null}
          {fanTeam ? (
            <>
              <Pressable accessibilityLabel={copyText("팀 전환")} accessibilityRole="button" accessibilityState={{ expanded: teamSwitcherOpen }} onPress={() => setTeamSwitcherOpen((open) => !open)} style={styles.teamSwitch}>
                <View style={[styles.teamMenuLogo, { backgroundColor: theme.surfaceMuted }]}><Image contentFit="contain" source={{ uri: resolveApiAssetUrl(`/logos/${fanTeam.slug}${colorScheme === 'dark' && FAN_DARK_LOGO_TEAMS.has(fanTeam.slug) ? '-white' : ''}.svg`)! }} style={styles.teamMenuLogoImage} /></View>
                <Text numberOfLines={1} style={{ color: theme.ink, ...fonts.bold, fontSize: 16, lineHeight: 24 }}>{fanTeam.shortName}</Text>
                <ChevronDown color={theme.ink} size={16} style={teamSwitcherOpen ? styles.teamSwitchChevronOpen : null} />
              </Pressable>
              {teamSwitcherOpen ? (
                <View accessibilityLabel={copyText("팀 팬페이지 이동")} accessibilityRole="menu" style={[styles.teamMenu, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                  {fanHeaderTeams.map((team) => {
                    const whiteLogo = colorScheme === 'dark' && FAN_DARK_LOGO_TEAMS.has(team.slug);
                    const logoUri = resolveApiAssetUrl(`/logos/${team.slug}${whiteLogo ? '-white' : ''}.svg`);
                    return (
                      <Pressable accessibilityLabel={copyText("{0} 팬페이지로 이동", [copyText(team.name)])} accessibilityRole="menuitem" key={team.id} onPress={() => { setTeamSwitcherOpen(false); router.navigate(`/fan/${team.slug}` as never); }} style={({ pressed }) => [styles.teamMenuItem, pressed && { backgroundColor: theme.cardHover }]}>
                        <View style={[styles.teamMenuLogo, { backgroundColor: theme.surfaceMuted }]}><Image contentFit="contain" source={logoUri ? { uri: logoUri } : team.logo} style={styles.teamMenuLogoImage} /></View>
                        <Text numberOfLines={1} style={{ color: theme.ink, ...fonts.medium, fontSize: 14, lineHeight: 21 }}>{team.shortName}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
            </>
          ) : null}
        </View>
        <View style={styles.headerActions}>
          <LanguagePicker color={headerIconColor} />
          <Pressable accessibilityLabel={unreadCount ? [copyText('알림 열기'), copyText('읽지 않은 알림'), unreadCount].join(' ') : copyText('알림 열기')} onPress={() => setNotificationOpen(true)} style={styles.iconButton}>
            <Bell color={headerIconColor} size={20} />
            {unreadCount > 0 ? (
              <View accessibilityElementsHidden pointerEvents="none" style={[styles.notificationBadge, { backgroundColor: theme.accent }]}>
                <Text style={{ color: '#ffffff', ...fonts.medium, fontSize: 12, lineHeight: 16 }}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
              </View>
            ) : null}
          </Pressable>
          {session ? <MessageHeaderButton key={session.user.id} userId={session.user.id} /> : null}
          <Pressable
            accessibilityLabel={copyText("색상 모드 전환")}
            accessibilityRole="button"
            accessibilityState={{ disabled: isThemeChanging }}
            disabled={isThemeChanging}
            onPress={toggleTheme}
            style={styles.iconButton}>
            {colorScheme === 'dark' ? <Sun color={headerIconColor} size={20} /> : <Moon color={headerIconColor} size={20} />}
          </Pressable>
          <Pressable disabled={authLoading} onPress={() => session ? pathname !== '/me' && router.push('/me') : router.navigate(`/login?next=${encodeURIComponent(pathname)}` as never)} style={session ? styles.profileButton : styles.loginButton}>
            {session ? <RankAvatar fallback={viewer?.nickname ?? 'MY'} profileImageUrl={viewer?.profileImage?.url} tier={viewer?.tier} /> : <Text style={[styles.loginText, { ...fonts.medium }]}>{copyText("로그인")}</Text>}
          </Pressable>
        </View>
        </>}
      </Animated.View>

      {localItems.length > 0 ? (
        <Animated.View
          accessibilityRole="tablist"
          accessibilityLabel={fanTeam ? copyText("팬페이지 로컬 메뉴") : copyText("허브 로컬 메뉴")}
          style={[
            styles.localBar,
            {
              backgroundColor: theme.pageBackground,
              borderBottomColor: theme.border,
              borderBottomWidth: 1,
              top: Animated.add(headerOffset, insets.top + headerHeight),
            },
          ]}>
          <View style={styles.localContent}>
            {localItems.map((item) => {
              const href = String(item.href);
              const active = shellItemActive(pathname, item);
              return (
                <Pressable
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  aria-selected={active}
                  key={href}
                  onPress={() => router.navigate(item.href as Href)}
                  style={styles.localItem}>
                  <View style={styles.localLabel}>
                    <Text style={{ color: active ? accent : theme.muted, ...fonts.display, fontSize: 15, lineHeight: 22.5 }}>{copyText(item.label)}</Text>
                    {active ? <View style={[styles.activeLine, { backgroundColor: accent }]} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </Animated.View>
      ) : null}

      {stickyHeader ? (
        <Animated.View
          accessibilityElementsHidden={!stickyHeaderVisible}
          importantForAccessibility={stickyHeaderVisible ? 'auto' : 'no-hide-descendants'}
          pointerEvents={stickyHeaderVisible ? 'auto' : 'none'}
          style={[
            styles.stickyHeader,
            {
              opacity: stickyHeaderVisible ? 1 : 0,
              top: Animated.add(headerOffset, insets.top + headerHeight + localNavHeight),
            },
          ]}>
          {stickyHeader}
        </Animated.View>
      ) : null}

      {virtualList ? <FlatList
        refreshControl={screenRefreshControl}
        alwaysBounceVertical={refreshControl ? true : undefined}
        accessibilityLabel={virtualList.accessibilityLabel}
        data={virtualList.data}
        initialNumToRender={virtualList.initialNumToRender}
        ItemSeparatorComponent={() => <View style={{ height: virtualList.rowGap }} />}
        keyboardShouldPersistTaps="handled"
        keyExtractor={virtualList.keyExtractor}
        ListFooterComponent={<View>{listFooter}<View style={styles.footer}><MinionFooter accentColor={fanTeam?.primaryColor} /></View></View>}
        ListHeaderComponent={<>
          <View aria-hidden style={{ height: contentChromeOffset }} />
          <View style={[styles.content, { marginTop: contentFlowOffset }, contentStyle]}>{children}</View>
        </>}
        maxToRenderPerBatch={virtualList.maxToRenderPerBatch}
        onScroll={handleScroll}
        onViewableItemsChanged={virtualList.onViewableItemsChanged}
        onContentSizeChange={notifyAdViewportChanged}
        ref={listRef}
        removeClippedSubviews={false}
        renderItem={(info) => <View style={styles.virtualRow}>{virtualList.renderItem?.(info)}</View>}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        viewabilityConfig={virtualList.viewabilityConfig}
        windowSize={3}
      /> : <ScrollView
        removeClippedSubviews={false}
        refreshControl={screenRefreshControl}
        alwaysBounceVertical={refreshControl ? true : undefined}
        keyboardShouldPersistTaps="handled"
        onScroll={handleScroll}
        onContentSizeChange={notifyAdViewportChanged}
        ref={scrollViewRef}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}>
        <View aria-hidden style={{ height: contentChromeOffset }} />
        <View style={[styles.content, { marginTop: contentFlowOffset }, contentStyle]}>{children}</View>
        <View style={styles.footer}><MinionFooter accentColor={fanTeam?.primaryColor} /></View>
      </ScrollView>}

      {refreshControl ? pullIndicator : null}
      {Platform.OS === 'web' && refreshControl?.props.refreshing ? <View pointerEvents="none" style={{ position: 'absolute', top: contentChromeOffset + (stickyHeaderVisible ? stickyHeaderHeight : 0) + 8, alignSelf: 'center', zIndex: 40, padding: 8, borderRadius: 20, backgroundColor: theme.surface }}>
        <ActivityIndicator accessibilityLabel={copyText("새로고침 중")} color={accent} size="small" />
      </View> : null}
      <NotificationPanel onClose={() => setNotificationOpen(false)} open={notificationOpen} />
    </View>
  );
}

function MessageHeaderButton({ userId }: { userId: string }) {
  const copyText = useCopy();
  const router = useRouter();
  const { fonts, theme } = useMinionTheme();
  const { data, error, revalidate } = useCachedQuery<{ count: number }>(`${DIRECT_MESSAGES_API_PATH}?unread=1`, {
    cache: false,
    cacheScope: userId,
    cancelOnUnused: true,
    refreshOnFocus: true,
  });
  useFocusEffect(useCallback(() => {
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') revalidate();
    }, DIRECT_MESSAGE_POLL_MS);
    return () => clearInterval(timer);
  }, [revalidate]));
  const count = error ? 0 : data?.count ?? 0;
  return (
    <Pressable
      accessibilityLabel={count ? [copyText('쪽지함'), copyText('읽지 않은 쪽지'), count].join(' ') : copyText('쪽지함')}
      accessibilityRole="button"
      onPress={() => router.push('/me/messages')}
      style={styles.iconButton}>
      <Mail color={theme.muted} size={20} />
      {count > 0 ? (
        <View aria-hidden pointerEvents="none" style={[styles.notificationBadge, { backgroundColor: theme.accent, right: 2, top: 2 }]}>
          <Text style={{ color: '#ffffff', ...fonts.medium, fontSize: 12, lineHeight: 16 }}>{count > 9 ? '9+' : count}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safeTop: { left: 0, position: 'absolute', right: 0, top: 0, zIndex: 60 },
  header: { alignItems: 'center', borderBottomWidth: 1, flexDirection: 'row', height: 56, left: 0, paddingHorizontal: 12, position: 'absolute', right: 0, zIndex: 50 },
  brandArea: { alignItems: 'center', flexDirection: 'row', position: 'relative' },
  fanBrandArea: { flex: 1, minWidth: 0 },
  brandButton: { alignItems: 'center', height: 44, justifyContent: 'center' },
  brandButtonDefault: { marginLeft: 6 },
  teamMenu: { borderRadius: 16, borderWidth: 1, left: 0, overflow: 'hidden', padding: 8, position: 'absolute', top: 48, width: 224, zIndex: 52 },
  teamMenuBackdrop: { ...StyleSheet.absoluteFillObject, zIndex: 45 },
  teamMenuItem: { alignItems: 'center', borderRadius: 12, flexDirection: 'row', gap: 12, minHeight: 44, paddingHorizontal: 12 },
  teamMenuLogo: { alignItems: 'center', borderRadius: 14, height: 28, justifyContent: 'center', overflow: 'hidden', width: 28 },
  teamMenuLogoImage: { height: 20, width: 20 },
  teamSwitch: { alignItems: 'center', flexDirection: 'row', gap: 8, minHeight: 44, paddingHorizontal: 6 },
  teamSwitchChevronOpen: { transform: [{ rotate: '180deg' }] },
  headerActions: { alignItems: 'center', flexDirection: 'row', marginLeft: 'auto' },
  iconButton: { alignItems: 'center', height: 44, justifyContent: 'center', width: 44 },
  notificationBadge: { alignItems: 'center', borderRadius: 8, height: 16, justifyContent: 'center', minWidth: 16, paddingHorizontal: 2, position: 'absolute', right: 1, top: 1 },
  profileButton: { alignItems: 'center', height: 44, justifyContent: 'center', width: 32 },
  loginButton: { alignItems: 'center', backgroundColor: '#141517', borderRadius: 12, justifyContent: 'center', maxWidth: 76, minHeight: 44, paddingHorizontal: 12, paddingVertical: 8 },
  loginText: { color: '#ffffff', fontSize: 13, lineHeight: 19.5, maxWidth: 52 },
  backHeader: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  backButton: { left: 0, position: 'absolute' },
  localBar: { height: LOCAL_NAV_HEIGHT, left: 0, position: 'absolute', right: 0, zIndex: 40 },
  localContent: { flex: 1, flexDirection: 'row', paddingHorizontal: 8 },
  localItem: { alignItems: 'center', flex: 1, minWidth: 0, height: LOCAL_NAV_HEIGHT - 1, justifyContent: 'center' },
  localLabel: { alignItems: 'center', height: LOCAL_NAV_HEIGHT - 1, justifyContent: 'center', position: 'relative' },
  activeLine: { borderRadius: 999, bottom: 0, height: 3, left: -4, position: 'absolute', right: -4 },
  footer: { paddingHorizontal: 16 },
  stickyHeader: { left: 0, paddingHorizontal: 16, position: 'absolute', right: 0, zIndex: 30 },
  content: { gap: 16, paddingBottom: 0, paddingHorizontal: 16 },
  virtualRow: { paddingHorizontal: 16 },
});
