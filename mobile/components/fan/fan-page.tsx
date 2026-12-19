import { useLocale } from 'use-intl';
import { useCopy } from "@/lib/i18n";
import { useFanMedia } from '@/components/fan/use-fan-media';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Bell from 'lucide-react-native/icons/bell';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Heart from 'lucide-react-native/icons/heart';
import MessageCircle from 'lucide-react-native/icons/message-circle';
import Star from 'lucide-react-native/icons/star';
import ThumbsUp from 'lucide-react-native/icons/thumbs-up';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { ContentBanner } from '@/components/ads/content-banner';
import { TeamLogo } from '@/components/data/team-logo';
import { boardLabel, displayAuthor, formatCommunityDate } from '@/components/community/community-utils';
import { ErrorState } from '@/components/feedback-states';
import { FanCalendarDialog } from '@/components/fan/fan-calendar-dialog';
import { FanLoadingSkeleton } from '@/components/fan/fan-loading-skeleton';
import { FanInstagramModal } from '@/components/fan/fan-instagram-modal';
import { FanNotificationPreferenceSheet } from '@/components/fan/fan-notification-preference-sheet';
import { FanPlayers } from '@/components/fan/fan-players';
import { FanSchedule } from '@/components/fan/fan-schedule';
import { FAN_POSITION_ORDER, FanEmpty, FanSectionHeading, FanVideoThumbnail, InstagramGlyph } from '@/components/fan/fan-shared';
import { FanSocial } from '@/components/fan/fan-social';
import { FanVideos } from '@/components/fan/fan-videos';
import { KitschEmptyState } from '@/components/kitsch-empty-state';
import { ShellSegmentedControl } from '@/components/shell-segmented-control';
import { MinionScreen } from '@/components/minion-screen';
import { getMinionTeam } from '@/constants/teams';
import { useScreenQuery } from '@/hooks/use-screen-query';
import { useCachedQuery } from '@/hooks/use-cached-query';
import { useMinionTheme } from '@/hooks/use-minion-theme';
import { mutateMobileApi, resolveApiAssetUrl, type MobileCommunityPostSummary, type MobileMatchSummary, type MobileTeamDetailDto, type MobileTeamFanDto, type MobileTeamFavoriteDto, type MobileTeamNotificationDto, type MobileTeamNotificationSelection } from '@/lib/api-client';
import { fanAccentText, fanHeaderControlColor } from '@/lib/fan-colors';
import { getLocalFavoriteTeamCooldown, recordLocalFavoriteTeamChange } from '@/lib/favorite-team-cooldown';
import { getPushPermissionStatus, openPushNotificationSettings, requestPushPermission, requestPushPermissionAndRegister, syncPushTokenIfAuthorized } from '@/lib/push-notifications';
import { formatTimeKST } from '@/lib/schedule-dates';
import { useAuth } from '@/providers/auth-provider';
import { favoriteTeamConfirmationMessage, favoriteTeamCooldownMessage } from '../../../lib/fan/favorite-team-cooldown';

export type FanPageSection = 'home' | 'players' | 'schedule' | 'social' | 'videos';

export function FanPage({ section }: { section: FanPageSection }) {
  const copyText = useCopy();
  const params = useLocalSearchParams<{ team?: string | string[] }>();
  const teamSlug = Array.isArray(params.team) ? params.team[0] : params.team;
  const path = teamSlug ? `/api/mobile/v1/teams/${encodeURIComponent(teamSlug)}?section=${section}&view=paged` : '/api/mobile/v1/teams/__missing__';
  const { data, error, loading, refresh, refreshControl } = useScreenQuery<MobileTeamDetailDto>(path, { enabled: Boolean(teamSlug) });

  const mediaNavigation = teamSlug && (section === 'social' || section === 'videos') ? <FanMediaNavigation teamSlug={teamSlug} section={section} /> : null;

  if (loading && !data) return <MinionScreen refreshControl={refreshControl} contentStyle={styles.screenContent}>{mediaNavigation}<FanLoadingSkeleton section={section} /></MinionScreen>;
  if (error && !data) return <MinionScreen refreshControl={refreshControl} contentStyle={styles.screenContent}>{mediaNavigation}<View style={styles.error}><ErrorState onRetry={refresh} title={error} /></View></MinionScreen>;
  if (!data) return <MinionScreen refreshControl={refreshControl} contentStyle={styles.screenContent}>{mediaNavigation}<View style={styles.error}><ErrorState onRetry={refresh} title={copyText("팀 정보를 찾을 수 없습니다.")} /></View></MinionScreen>;

  return (
    <MinionScreen refreshControl={refreshControl} contentStyle={styles.screenContent}>
      {mediaNavigation}
      {section === 'home' ? <FanHome data={data} /> : null}
      {section === 'schedule' ? <><FanSchedule data={data} /><ContentBanner placement="fan-page-1" enabled={(data.matches?.length ?? 0) > 0} /></> : null}
      {section === 'players' ? <FanPlayers players={data.players} team={data.team} /> : null}
      {section === 'social' ? <PagedMedia key={`${teamSlug}:${data.social[0]?.id ?? "empty"}`} initial={data} teamSlug={teamSlug!} section="social" /> : null}
      {section === 'videos' ? <PagedMedia key={`${teamSlug}:${data.videos[0]?.id ?? "empty"}`} initial={data} teamSlug={teamSlug!} section="videos" /> : null}
    </MinionScreen>
  );
}

function FanMediaNavigation({ teamSlug, section }: { teamSlug: string; section: 'social' | 'videos' }) {
  const copyText = useCopy();
  const router = useRouter();
  return <View style={{ paddingHorizontal: 16, paddingTop: 20, marginBottom: 4 }}><ShellSegmentedControl items={[{ value: 'social', label: '소셜' }, { value: 'videos', label: '영상' }]} selected={section} onSelect={(value) => router.navigate(`/fan/${teamSlug}/${value}` as never)} label={copyText("미디어 종류")} stretch /></View>;
}

function PagedMedia({ initial, teamSlug, section }: { initial: MobileTeamDetailDto; teamSlug: string; section: 'social' | 'videos' }) {
  const { page, paging } = useFanMedia(initial, teamSlug, section);
  return section === 'social' ? <FanSocial items={page.social} teamName={page.team.shortName} paging={paging} /> : <FanVideos items={page.videos} teamName={page.team.shortName} paging={paging} />;
}

function FanHome({ data }: { data: MobileTeamDetailDto }) {
  const copyText = useCopy();
  const { session } = useAuth();
  const sortedPlayers = useMemo(() => [...data.players].sort((a, b) => FAN_POSITION_ORDER.indexOf(a.position ?? '') - FAN_POSITION_ORDER.indexOf(b.position ?? '')), [data.players]);
  const now = Date.now();
  const matches = data.matches ?? [];
  const upcoming = matches.filter((match) => match.status === 'scheduled' && new Date(match.startsAt).getTime() >= now);
  const completed = matches.filter((match) => match.status === 'completed' || new Date(match.startsAt).getTime() < now).reverse();
  const nextMatch = upcoming[0] ?? completed[0] ?? null;
  return (
    <View style={styles.home}>
      <FanChannelHeader key={`${data.team.id}:${session?.user.id ?? 'guest'}`} data={data} />
      <View style={styles.homeBody}>
        <View>
          <FanSectionHeading href={`/fan/${data.team.fanSiteHost}/schedule`}>{copyText("다음 경기")}</FanSectionHeading>
          {nextMatch ? <FanMatchRow match={nextMatch} teamId={data.team.id} /> : <FanEmpty>{copyText("등록된 경기가 없습니다.")}</FanEmpty>}
        </View>
        <ContentBanner placement="fan-page-2" enabled={matches.length > 0} />
        <HomeCommunityPreview items={data.community ?? []} teamColor={data.team.primaryColor} teamSlug={data.team.fanSiteHost} />
        <HomeSocialPreview items={data.social} teamSlug={data.team.fanSiteHost} />
        <HomeVideoPreview items={data.videos} teamSlug={data.team.fanSiteHost} />
        <HomeRoster players={sortedPlayers.slice(0, 5)} teamSlug={data.team.fanSiteHost} />
      </View>
    </View>
  );
}

function HomeCommunityPreview({ items, teamColor, teamSlug }: { items: MobileTeamDetailDto['community']; teamColor: string; teamSlug: string }) {
  const copyText = useCopy();
  const router = useRouter();
  const title = items.length > 0 && items.every((post) => post.isHot) ? '인기글' : '최신글';
  return (
    <View>
      <FanSectionHeading href={`/fan/${teamSlug}/community`}>{copyText(title)}</FanSectionHeading>
      {items.length ? (
        items.slice(0, 6).map((post) => (
          <HomeCommunityRow
            key={post.id}
            onPress={() => router.push(`/fan/${teamSlug}/community/post/${post.id}` as never)}
            post={post}
            teamColor={teamColor}
          />
        ))
      ) : (
        <View style={[styles.communityEmpty, { borderColor: teamColor }]}>
          <KitschEmptyState body="화력 좋은 글이 생기면 바로 모아둘게요." character="megapon" compact plain title={copyText("인기글 충전 중")} />
        </View>
      )}
    </View>
  );
}

function HomeCommunityRow({ onPress, post, teamColor }: { onPress: () => void; post: MobileCommunityPostSummary; teamColor: string }) {
  const locale = useLocale();
  const copyText = useCopy();
  const { width } = useWindowDimensions();
  const { fonts, theme } = useMinionTheme();
  const wideMobile = width >= 390;
  const detailSize = 13;
  const thumbnailUrl = resolveApiAssetUrl(post.thumbnail?.url);
  return (
    <Pressable
      accessibilityLabel={copyText("{0} 게시글 보기", [post.title])}
      accessibilityRole="link"
      onPress={onPress}
      style={[styles.communityRow, { borderBottomColor: theme.divider, gap: wideMobile ? 12 : 10, minHeight: wideMobile ? 65 : 58 }]}
    >
      <View style={styles.communityMain}>
        <View style={styles.communityTitleRow}>
          <Text style={{ color: teamColor, ...fonts.medium, fontSize: detailSize }}>{copyText(boardLabel(post.boardType, 'team'))}</Text>
          {post.isHot ? <Text style={[styles.communityHot, { backgroundColor: `${teamColor}1f`, color: teamColor, ...fonts.medium, fontSize: detailSize, lineHeight: detailSize }]}>{copyText("인기")}</Text> : null}
          <Text numberOfLines={1} style={[styles.communityTitle, { color: theme.ink, ...fonts.medium }]}>{post.title}</Text>
        </View>
        <View style={[styles.communityMetaRow, { gap: wideMobile ? 8 : 6 }]}>
          <Text numberOfLines={1} style={[styles.communityAuthor, { color: theme.text, ...fonts.medium, fontSize: detailSize }]}>{displayAuthor(post.author)}</Text>
          <Text style={[styles.communityMeta, { color: theme.muted, ...fonts.regular, fontSize: detailSize }]}>{formatCommunityDate(post.createdAt, locale)}</Text>
          <View style={styles.communityStat}><MessageCircle color={theme.muted} size={11} strokeWidth={1.8} /><Text style={[styles.communityMeta, { color: theme.muted, ...fonts.regular, fontSize: detailSize }]}>{post.commentCount.toLocaleString('ko-KR')}</Text></View>
          <View style={styles.communityStat}><ThumbsUp color={theme.muted} size={11} strokeWidth={1.8} /><Text style={[styles.communityMeta, { color: theme.muted, ...fonts.regular, fontSize: detailSize }]}>{post.likeCount.toLocaleString('ko-KR')}</Text></View>
        </View>
      </View>
      {thumbnailUrl ? <Image contentFit="cover" source={{ uri: thumbnailUrl }} style={[styles.communityThumbnail, { backgroundColor: theme.surfaceMuted }, wideMobile ? styles.communityThumbnailWide : null]} transition={150} /> : null}
    </Pressable>
  );
}

function FanChannelHeader({ data }: { data: MobileTeamDetailDto }) {
  const locale = useLocale();
  const cooldown = (until: string) => locale === 'ko' ? favoriteTeamCooldownMessage(until) : copyText('{0}까지 최애팀을 선택·변경·해제할 수 없습니다.', [new Date(until).toLocaleString(locale, { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Seoul' })]);
  const copyText = useCopy();
  const router = useRouter();
  const { colorScheme, favoriteTeam, fonts, setFavoriteTeam, showToast, theme } = useMinionTheme();
  const { refreshViewer, session, viewer } = useAuth();
  const headerUrl = resolveApiAssetUrl(data.headerImage?.url);
  const fanPath = `/api/mobile/v1/teams/${encodeURIComponent(data.team.fanSiteHost)}/fan`;
  const notificationPath = `/api/mobile/v1/teams/${encodeURIComponent(data.team.fanSiteHost)}/notifications`;
  const cacheScope = session?.user.id ?? 'guest';
  const { data: fanState, refresh: refreshFanState } = useCachedQuery<MobileTeamFanDto>(fanPath, { cache: false, cacheScope, refreshOnFocus: true });
  const { data: notificationState, refresh: refreshNotificationState } = useCachedQuery<MobileTeamNotificationDto>(notificationPath, { cache: false, cacheScope, enabled: Boolean(session), refreshOnFocus: true });
  const [followingOverride, setFollowingOverride] = useState<boolean | null>(null);
  const [countOverride, setCountOverride] = useState<number | null>(null);
  const [notificationOverride, setNotificationOverride] = useState<boolean | null>(null);
  const [notificationSheetOpen, setNotificationSheetOpen] = useState(false);
  const [pending, setPending] = useState<'favorite' | 'follow' | 'notification' | null>(null);
  const staticTeam = getMinionTeam(data.team.slug) ?? getMinionTeam(data.team.fanSiteHost);
  const favorite = favoriteTeam?.id === data.team.id || favoriteTeam?.slug === data.team.slug || viewer?.favoriteTeamId === data.team.id;
  const following = followingOverride ?? fanState?.following ?? false;
  const fanCount = countOverride ?? fanState?.fanCount ?? 0;
  const notificationEnabled = notificationOverride ?? notificationState?.enabled ?? false;
  const foreground = headerUrl ? '#ffffff' : theme.ink;
  const controlBackground = theme.surface;
  const controlBorder = theme.border;
  const controlForeground = fanHeaderControlColor(colorScheme === 'dark');
  const teamAccent = fanAccentText(data.team.primaryColor);

  useEffect(() => {
    if (!fanState) return;
    setFollowingOverride(null);
    setCountOverride(null);
  }, [fanState]);

  useEffect(() => {
    if (staticTeam && viewer?.favoriteTeamId === data.team.id && favoriteTeam?.id !== staticTeam.id) setFavoriteTeam(staticTeam);
  }, [data.team.id, favoriteTeam?.id, setFavoriteTeam, staticTeam, viewer?.favoriteTeamId]);

  async function toggleFollow() {
    if (pending) return;
    const next = !following;
    if (!next && favorite && !session) {
      const blockedUntil = await getLocalFavoriteTeamCooldown();
      if (blockedUntil) {
        showToast(cooldown(blockedUntil), 'error');
        return;
      }
    }
    if (!next && favorite) {
      Alert.alert(
        copyText('최애팀 해제'),
        copyText(favoriteTeamConfirmationMessage('{0}', false), [copyText(data.team.name)]),
        [
          { style: 'cancel', text: copyText('취소') },
          { text: copyText('확인'), onPress: () => void applyFollow(next) },
        ],
      );
      return;
    }
    await applyFollow(next);
  }

  async function applyFollow(next: boolean) {
    if (pending) return;
    setFollowingOverride(next);
    setCountOverride(Math.max(0, fanCount + (next ? 1 : -1)));
    setPending('follow');
    try {
      const result = await mutateMobileApi<MobileTeamFanDto>(fanPath, 'POST', { following: next });
      setFollowingOverride(result.following);
      setCountOverride(result.fanCount);
      if (!result.following && favorite) {
        setFavoriteTeam(null);
        if (!session) await recordLocalFavoriteTeamChange();
      }
      showToast(result.following ? copyText('팬 등록 완료') : copyText('팬 등록 해제'), 'success');
      if (result.following) setNotificationSheetOpen(true);
      refreshFanState();
    } catch (caught) {
      setFollowingOverride(null);
      setCountOverride(null);
      showToast(caught instanceof Error ? caught.message : copyText('팬 상태를 바꾸지 못했습니다.'), 'error');
    } finally { setPending(null); }
  }

  async function applyFavorite(next: boolean) {
    if (!staticTeam || pending) return;
    setPending('favorite');
    try {
      const result = await mutateMobileApi<MobileTeamFavoriteDto>(`/api/mobile/v1/teams/${encodeURIComponent(data.team.fanSiteHost)}/favorite`, 'POST', { favorite: next });
      setFavoriteTeam(result.favorite ? staticTeam : null);
      if (!session) await recordLocalFavoriteTeamChange();
      if (result.favorite) {
        setFollowingOverride(true);
        setCountOverride(following ? fanCount : fanCount + 1);
      }
      await refreshViewer();
      refreshFanState();
      showToast({
        title: result.favorite ? copyText("{0}, 내 최애팀", [copyText(data.team.name)]) : copyText('최애팀 설정 해제'),
        description: result.favorite ? copyText('자동으로 팔로우했습니다. 7일 후 다시 변경할 수 있습니다.') : copyText('7일 후 다른 최애팀을 선택할 수 있습니다.'),
      }, 'success');
    } catch (caught) { showToast(caught instanceof Error ? caught.message : copyText('최애팀을 설정하지 못했습니다.'), 'error'); }
    finally { setPending(null); }
  }

  async function toggleFavorite() {
    if (!staticTeam || pending) return;
    if (!session) {
      const blockedUntil = await getLocalFavoriteTeamCooldown();
      if (blockedUntil) {
        showToast(cooldown(blockedUntil), 'error');
        return;
      }
    }
    const next = !favorite;
    Alert.alert(
      next ? copyText('최애팀 설정') : copyText('최애팀 해제'),
      copyText(favoriteTeamConfirmationMessage('{0}', next), [copyText(data.team.name)]),
      [
        { style: 'cancel', text: copyText('취소') },
        { text: copyText('확인'), onPress: () => void applyFavorite(next) },
      ],
    );
  }

  async function offerDevicePushAfterEnabling() {
    try {
      const permission = await getPushPermissionStatus();
      if (permission.status === 'granted') {
        void syncPushTokenIfAuthorized();
      } else if (permission.status === 'undetermined' && permission.canAskAgain) {
        Alert.alert(
          copyText('푸시 알림 받기'),
          copyText('팔로우한 팀의 경기와 콘텐츠 소식을 앱 밖에서도 받으려면 알림 권한이 필요해요. 알림 종류는 내 정보에서 선택할 수 있어요.'),
          [
            { style: 'cancel', text: copyText('나중에') },
            {
              text: copyText('알림 받기'),
              onPress: () => {
                const request = session ? requestPushPermissionAndRegister() : requestPushPermission();
                void request
                  .then((next) => showToast(next.status === 'granted' ? copyText('이 기기의 푸시 알림을 켰습니다.') : copyText('푸시 알림이 허용되지 않았습니다.'), next.status === 'granted' ? 'success' : 'error'))
                  .catch((error) => showToast(error instanceof Error ? error.message : copyText('푸시 알림을 설정하지 못했습니다.'), 'error'));
              },
            },
          ],
        );
      } else if (permission.status === 'denied') {
        Alert.alert(
          copyText('알림 권한이 꺼져 있어요'),
          copyText('팔로우한 팀의 소식을 앱 밖에서도 받으려면 기기 설정에서 MINION 알림을 허용해주세요.'),
          [
            { style: 'cancel', text: copyText('나중에') },
            { text: copyText('설정으로 이동'), onPress: () => void openPushNotificationSettings() },
          ],
        );
      }
    } catch (error) {
      console.log('[fan] push permission check failed:', error);
      showToast(copyText('팀 경기 알림은 켜졌지만 기기 푸시 상태를 확인하지 못했습니다.'), 'error');
    }
  }

  async function toggleNotification() {
    if (pending) return;
    if (!session) { router.push(`/login?next=/fan/${data.team.fanSiteHost}` as never); return; }
    const next = !notificationEnabled;
    setNotificationOverride(next);
    setPending('notification');
    try {
      const result = await mutateMobileApi<MobileTeamNotificationDto>(notificationPath, 'POST', { enabled: next });
      setNotificationOverride(result.enabled);
      refreshNotificationState();
      await refreshViewer();
      showToast(result.enabled ? copyText('새 소식이 오면 알려드릴게요.') : copyText('새 소식 알림을 보내지 않을게요.'), 'success');
      if (result.enabled) void offerDevicePushAfterEnabling();
    } catch (caught) {
      setNotificationOverride(null);
      showToast(caught instanceof Error ? caught.message : copyText('알림 설정을 바꾸지 못했습니다.'), 'error');
    } finally { setPending(null); }
  }

  async function saveNotificationSelection(selection: MobileTeamNotificationSelection) {
    if (pending || !session) return;
    setPending('notification');
    try {
      const result = await mutateMobileApi<MobileTeamNotificationDto>(notificationPath, 'POST', { selection });
      setNotificationOverride(result.enabled);
      setNotificationSheetOpen(false);
      refreshNotificationState();
      await refreshViewer();
      showToast(result.enabled ? copyText('알림 설정 완료') : copyText('알림 없이 팔로우'), 'success');
      if (result.enabled) void offerDevicePushAfterEnabling();
    } catch (caught) {
      showToast(caught instanceof Error ? caught.message : copyText('알림 설정을 저장하지 못했습니다.'), 'error');
    } finally {
      setPending(null);
    }
  }

  return (
    <>
    <View style={[styles.channelHeader, { borderBottomColor: theme.border, height: headerUrl ? 220 : 132 }]}>
      {headerUrl ? <Image contentFit="cover" contentPosition={{ left: 'center', top: '34%' }} source={{ uri: headerUrl }} style={StyleSheet.absoluteFill} /> : null}
      {headerUrl ? <LinearGradient colors={['rgba(0,0,0,0.18)', 'rgba(0,0,0,0.34)', 'rgba(0,0,0,0.68)']} locations={[0, 0.48, 1]} style={StyleSheet.absoluteFill} /> : null}
      <View style={styles.channelContent}>
        <View style={[styles.channelLogo, { backgroundColor: headerUrl ? '#ffffff' : theme.surface, borderColor: headerUrl ? '#ffffff' : theme.border }]}><TeamLogo plain size={48} team={data.team} themeAware={!headerUrl} /></View>
        <View style={styles.channelInfo}>
          <Text numberOfLines={1} style={[styles.channelTitle, { color: foreground, ...fonts.display }]}>{data.team.shortName} {copyText("팬 커뮤니티")}</Text>
          <View style={styles.headerActions}>
            <HeaderControl accessibilityLabel={following ? copyText("{0} 팔로우 취소", [data.team.shortName]) : copyText("{0} 팔로우", [data.team.shortName])} background={controlBackground} border={controlBorder} disabled={Boolean(pending)} onPress={() => void toggleFollow()} wide>
              <Heart color={following ? data.team.primaryColor : controlForeground} fill={following ? data.team.primaryColor : 'none'} size={16} strokeWidth={2.4} />
              <Text style={{ color: following ? data.team.primaryColor : controlForeground, ...fonts.medium, fontSize: 12 }}>{new Intl.NumberFormat(locale, { maximumFractionDigits: 1, notation: 'compact' }).format(fanCount)}</Text>
            </HeaderControl>
            <HeaderControl accessibilityLabel={favorite ? copyText("{0} 최애팀 해제", [data.team.shortName]) : copyText("{0} 최애팀 설정", [data.team.shortName])} background={controlBackground} border={controlBorder} disabled={!staticTeam || Boolean(pending)} onPress={() => void toggleFavorite()}><Star color={favorite ? teamAccent : controlForeground} fill={favorite ? teamAccent : 'none'} size={17} strokeWidth={2.3} /></HeaderControl>
            <HeaderControl accessibilityLabel={notificationEnabled ? copyText("팬 채널 알림 끄기") : copyText("팬 채널 알림 켜기")} background={controlBackground} border={controlBorder} disabled={Boolean(pending)} onPress={() => void toggleNotification()}><Bell color={notificationEnabled ? data.team.primaryColor : controlForeground} fill={notificationEnabled ? data.team.primaryColor : 'none'} size={16} /></HeaderControl>
            <FanCalendarDialog teamSlug={data.team.fanSiteHost} background={controlBackground} border={controlBorder} events={data.calendarEvents} iconColor={controlForeground} matches={data.matches} teamShort={data.team.shortName} />
          </View>
        </View>
      </View>
    </View>
    {notificationSheetOpen ? <FanNotificationPreferenceSheet
      canConfigure={Boolean(session)}
      onClose={() => setNotificationSheetOpen(false)}
      onLogin={() => {
        setNotificationSheetOpen(false);
        router.push(`/login?next=/fan/${data.team.fanSiteHost}` as never);
      }}
      onSave={saveNotificationSelection}
      open
      teamColor={data.team.primaryColor}
      teamName={data.team.shortName}
    /> : null}
    </>
  );
}

function HeaderControl({ accessibilityLabel, background, border, children, disabled, onPress, wide = false }: { accessibilityLabel: string; background: string; border: string; children: React.ReactNode; disabled?: boolean; onPress: () => void; wide?: boolean }) {
  return <Pressable accessibilityLabel={accessibilityLabel} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.headerControl, wide ? styles.headerControlWide : null, { backgroundColor: background, borderColor: border, opacity: disabled ? 0.6 : pressed ? 0.8 : 1 }]}>{children}</Pressable>;
}

function FanMatchRow({ match, teamId }: { match: MobileMatchSummary; teamId: string }) {
  const copyText = useCopy();
  const locale = useLocale();
  const router = useRouter();
  const { fonts, theme } = useMinionTheme();
  const ownIsA = match.teamA?.id === teamId;
  const opponent = ownIsA ? match.teamB : match.teamA;
  const scheduled = match.status !== 'completed';
  const ownScore = ownIsA ? match.teamAScore : match.teamBScore;
  const opponentScore = ownIsA ? match.teamBScore : match.teamAScore;
  const won = match.winnerTeamId ? match.winnerTeamId === teamId : ownScore !== null && opponentScore !== null ? ownScore > opponentScore : false;
  const badge = scheduled ? copyText('예정') : won ? 'W' : 'L';
  const date = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'Asia/Seoul', weekday: 'short' }).format(new Date(match.startsAt));
  return (
    <Pressable onPress={() => router.navigate(`/matches/${encodeURIComponent(match.id)}` as never)} style={({ pressed }) => [styles.matchRow, { backgroundColor: pressed ? theme.cardHover : theme.surface, borderColor: theme.border }]}>
      <View style={[styles.matchBadge, { backgroundColor: scheduled ? theme.surfaceMuted : won ? dataColor(match, teamId) : theme.muted }]}><Text style={{ color: scheduled ? theme.ink : '#ffffff', ...fonts.medium, fontSize: 12 }}>{copyText(badge)}</Text></View>
      <TeamLogo size={32} team={opponent} themeAware />
      <View style={styles.matchInfo}>
        <View style={styles.matchTitleRow}><Text numberOfLines={1} style={{ color: theme.ink, flexShrink: 1, ...fonts.black, fontSize: 14 }}>{opponent?.shortName ?? 'TBD'}</Text>{!scheduled && ownScore !== null && opponentScore !== null ? <Text style={{ color: theme.text, ...fonts.black, fontSize: 14 }}>{ownScore} : {opponentScore}</Text> : null}</View>
        <Text numberOfLines={1} style={{ color: theme.muted, ...fonts.medium, fontSize: 12, lineHeight: 18 }}>{date}{match.name?.trim() ? ` · ${match.name.trim()}` : ''}{scheduled ? ` · ${formatTimeKST(match.startsAt)}` : ''}</Text>
      </View>
      <ChevronRight color={scheduled ? dataColor(match, teamId) : theme.muted} size={14} />
    </Pressable>
  );
}

function dataColor(match: MobileMatchSummary, teamId: string) {
  const team = match.teamA?.id === teamId ? match.teamA : match.teamB;
  return team?.primaryColor ?? '#03de8a';
}

function HomeSocialPreview({ items, teamSlug }: { items: MobileTeamDetailDto['social']; teamSlug: string }) {
  const copyText = useCopy();
  const { width } = useWindowDimensions();
  const { theme } = useMinionTheme();
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const cardWidth = (width - 48) / 3;
  const previewItems = items.slice(0, 12);
  return (
    <View>
      <FanSectionHeading href={`/fan/${teamSlug}/social`}>{copyText("소셜 피드")}</FanSectionHeading>
      {previewItems.length ? <ScrollView contentContainerStyle={styles.socialRail} horizontal showsHorizontalScrollIndicator={false}>{previewItems.map((item, index) => { const url = resolveApiAssetUrl(item.image?.url); return <Pressable accessibilityLabel={copyText("{0} 소셜 게시물", [item.ownerName])} key={item.id} onPress={() => setOpenIndex(index)} style={[styles.socialCard, { backgroundColor: theme.surfaceMuted, width: cardWidth }]}>{url ? <Image contentFit="cover" source={{ uri: url }} style={StyleSheet.absoluteFill} transition={120} /> : null}<InstagramGlyph color="#ffffff" size={16} style={styles.socialIcon} /></Pressable>; })}</ScrollView> : <FanEmpty>{copyText("아직 보여줄 소셜 피드가 없습니다.")}</FanEmpty>}
      {openIndex !== null ? <FanInstagramModal items={previewItems} onClose={() => setOpenIndex(null)} startIndex={openIndex} /> : null}
    </View>
  );
}

function HomeVideoPreview({ items, teamSlug }: { items: MobileTeamDetailDto['videos']; teamSlug: string }) {
  const copyText = useCopy();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const cardWidth = (width - 32) / 1.18;
  return (
    <View>
      <FanSectionHeading href={`/fan/${teamSlug}/videos`}>{copyText("최신 영상")}</FanSectionHeading>
      {items.length ? <ScrollView contentContainerStyle={styles.videoRail} horizontal showsHorizontalScrollIndicator={false}>{items.slice(0, 12).map((item) => <Pressable accessibilityLabel={copyText("{0} 영상", [item.title])} key={item.id} onPress={() => router.navigate(`/fan/${teamSlug}/videos` as never)} style={{ width: cardWidth }}><FanVideoThumbnail compact item={item} /></Pressable>)}</ScrollView> : <FanEmpty>{copyText("등록된 영상이 없습니다.")}</FanEmpty>}
    </View>
  );
}

function HomeRoster({ players, teamSlug }: { players: MobileTeamDetailDto['players']; teamSlug: string }) {
  const copyText = useCopy();
  const router = useRouter();
  const { fonts, theme } = useMinionTheme();
  return (
    <View>
      <FanSectionHeading href={`/fan/${teamSlug}/players`}>{copyText("선수단")}</FanSectionHeading>
      {players.length ? <ScrollView contentContainerStyle={styles.rosterRail} horizontal showsHorizontalScrollIndicator={false}>{players.map((player) => { const imageUrl = resolveApiAssetUrl(player.profileImage?.url); return <Pressable accessibilityLabel={copyText("{0} {1} 선수 보기", [player.name, player.position])} accessibilityRole="link" key={player.id} onPress={() => router.navigate(`/players/${player.slug}` as never)} style={[styles.rosterChip, { backgroundColor: theme.surfaceMuted, borderColor: theme.border }]}>{imageUrl ? <Image contentFit="cover" contentPosition="top" source={{ uri: imageUrl }} style={StyleSheet.absoluteFill} transition={120} /> : <View style={styles.rosterFallback}><Text style={{ color: theme.muted, ...fonts.medium, fontSize: 20 }}>{player.name.slice(0, 2)}</Text></View>}<LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.16)', 'rgba(0,0,0,0.86)']} locations={[0, 0.5, 1]} pointerEvents="none" style={StyleSheet.absoluteFill} /><View style={styles.rosterLabel}><Text numberOfLines={1} style={{ color: '#ffffff', ...fonts.black, fontSize: 15, lineHeight: 19 }}>{player.name}</Text><Text style={{ color: 'rgba(255,255,255,0.8)', ...fonts.medium, fontSize: 13, lineHeight: 17 }}>{player.position}</Text></View></Pressable>; })}</ScrollView> : <FanEmpty>{copyText("등록된 선수가 없습니다.")}</FanEmpty>}
    </View>
  );
}

const styles = StyleSheet.create({
  channelContent: { alignItems: 'flex-end', flexDirection: 'row', gap: 16, paddingBottom: 20, paddingHorizontal: 16 },
  channelHeader: { borderBottomWidth: 1, justifyContent: 'flex-end', overflow: 'hidden', position: 'relative' },
  channelInfo: { flex: 1, height: 68, justifyContent: 'center', minWidth: 0 },
  channelLogo: { alignItems: 'center', borderRadius: 12, borderWidth: 1, height: 68, justifyContent: 'center', width: 68 },
  channelTitle: { fontSize: 24, letterSpacing: -0.84, lineHeight: 26 },
  communityAuthor: { flexShrink: 1, fontSize: 13, lineHeight: 19.5, maxWidth: 112 },
  communityEmpty: { borderRadius: 16, borderStyle: 'dashed', borderWidth: 2 },
  communityHot: { borderRadius: 999, overflow: 'hidden', paddingHorizontal: 6, paddingVertical: 2 },
  communityMain: { flex: 1, minWidth: 0 },
  communityMeta: { fontSize: 13, lineHeight: 19.5 },
  communityMetaRow: { alignItems: 'center', flexDirection: 'row', gap: 8, marginTop: 2, overflow: 'hidden' },
  communityRow: { alignItems: 'center', borderBottomWidth: 1, flexDirection: 'row', paddingVertical: 8 },
  communityStat: { alignItems: 'center', flexDirection: 'row', gap: 4 },
  communityThumbnail: { borderRadius: 6, height: 51, width: 68 },
  communityThumbnailWide: { borderRadius: 8, height: 57, width: 76 },
  communityTitle: { flex: 1, fontSize: 14, lineHeight: 21 },
  communityTitleRow: { alignItems: 'center', flexDirection: 'row', gap: 6, minWidth: 0 },
  error: { paddingHorizontal: 16, paddingVertical: 20 },
  headerActions: { alignItems: 'center', flexDirection: 'row', gap: 8, marginTop: 6 },
  headerControl: { alignItems: 'center', borderRadius: 18, borderWidth: 1, flexDirection: 'row', height: 36, justifyContent: 'center', width: 36 },
  headerControlWide: { gap: 6, paddingHorizontal: 12, width: 'auto' },
  home: { gap: 0 },
  homeBody: { gap: 20, paddingHorizontal: 16, paddingVertical: 20 },
  matchBadge: { alignItems: 'center', borderRadius: 6, height: 32, justifyContent: 'center', width: 40 },
  matchInfo: { flex: 1, minWidth: 0 },
  matchRow: { alignItems: 'center', borderRadius: 12, borderWidth: 1, flexDirection: 'row', gap: 10, height: 56, overflow: 'hidden', paddingHorizontal: 12 },
  matchTitleRow: { alignItems: 'baseline', flexDirection: 'row', gap: 6 },
  rosterChip: { borderRadius: 12, borderWidth: 1, height: 148, overflow: 'hidden', position: 'relative', width: 112 },
  rosterFallback: { alignItems: 'center', bottom: 0, justifyContent: 'center', left: 0, position: 'absolute', right: 0, top: 0 },
  rosterLabel: { bottom: 0, left: 0, paddingBottom: 12, paddingHorizontal: 12, paddingTop: 32, position: 'absolute', right: 0 },
  rosterRail: { gap: 10, paddingBottom: 4 },
  screenContent: { gap: 0, marginTop: 0, paddingHorizontal: 0 },
  socialCard: { aspectRatio: 3 / 4, borderRadius: 12, overflow: 'hidden' },
  socialIcon: { position: 'absolute', right: 8, top: 8 },
  socialRail: { gap: 8 },
  videoRail: { gap: 12 },
});
