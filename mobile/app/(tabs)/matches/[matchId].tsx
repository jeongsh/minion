import { useCopy } from "@/lib/i18n";
import { useLocalSearchParams } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import { useCallback, useMemo, useRef, useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';

import { ContentBanner } from '@/components/ads/content-banner';
import { ErrorState } from '@/components/feedback-states';
import { CompactScoreboard } from '@/components/matches/compact-scoreboard';
import { LiveMatchFeed } from '@/components/matches/live-match-feed';
import { MatchHeader } from '@/components/matches/match-header';
import { MatchLoadingSkeleton } from '@/components/matches/match-loading-skeleton';
import { MatchPlayerStatTable } from '@/components/matches/match-player-stat-table';
import { MatchPlayerBuildPanel } from '@/components/matches/match-player-build-panel';
import { MatchPreviewTab } from '@/components/matches/match-preview-tab';
import { MatchRatingTab } from '@/components/matches/match-rating-tab';
import { MatchSetSelector } from '@/components/matches/match-set-selector';
import { MatchTabNav, type MatchTabKey } from '@/components/matches/match-tab-nav';
import { MatchVideoTab } from '@/components/matches/match-video-tab';
import { SetTimelineSection } from '@/components/matches/set-timeline-section';
import { MinionScreen } from '@/components/minion-screen';
import { useScreenQuery } from '@/hooks/use-screen-query';
import { useMinionTheme } from '@/hooks/use-minion-theme';
import { type MobileMatchTabDto } from '@/lib/api-client';
import { useAuth } from '@/providers/auth-provider';

const COLLAPSIBLE_HEADER_HEIGHT = 56;

export default function MatchDetailScreen() {
  const { matchId, set: requestedSet, tab: requestedTab, player: requestedPlayerId } = useLocalSearchParams<{ matchId: string; set?: string; tab?: string; player?: string }>();
  // 알림으로 같은 경기의 다른 세트에 재진입하면 기존 탭/세트 상태도 새 경로에 맞춘다.
  return <MatchDetailContent key={JSON.stringify([matchId, requestedSet, requestedTab, requestedPlayerId])} matchId={matchId} requestedSet={requestedSet} requestedTab={requestedTab} requestedPlayerId={requestedPlayerId} />;
}

function MatchDetailContent({ matchId, requestedSet, requestedTab, requestedPlayerId }: { matchId: string; requestedSet?: string; requestedTab?: string; requestedPlayerId?: string }) {
  const copyText = useCopy();
  const isFocused = useIsFocused();
  const { loading: authLoading, session } = useAuth();
  const { fonts, theme } = useMinionTheme();
  const [selectedSetId, setSelectedSetId] = useState<string | null>(requestedSet ?? null);
  const [activeTab, setActiveTab] = useState<MatchTabKey>(['preview', 'rating', 'live', 'video'].includes(requestedTab ?? '') ? requestedTab as MatchTabKey : 'data');
  const [setSelectorLayout, setSetSelectorLayout] = useState<{ tab: MatchTabKey; threshold: number } | null>(null);
  const [setSelectorStuck, setSetSelectorStuck] = useState(false);
  const latestScroll = useRef({ headerVisible: true, y: 0 });
  const setSelectorStuckRef = useRef(false);

  const path = useMemo(() => {
    const base = `/api/mobile/v1/matches/${encodeURIComponent(matchId ?? '')}`;
    return `${base}?view=paged&tab=${activeTab}${selectedSetId ? `&set=${encodeURIComponent(selectedSetId)}` : ''}`;
  }, [activeTab, matchId, selectedSetId]);

  const { data, error, loading, refresh, refreshControl } = useScreenQuery<MobileMatchTabDto>(path, { cache: 'memory', cacheScope: session?.user.id ?? 'guest', enabled: Boolean(matchId) && !authLoading && isFocused });
  const currentTab = data && data.sets.length === 0 && activeTab === 'data' ? 'preview' : activeTab;

  const updateSetSelectorStuck = useCallback((nextStuck: boolean) => {
    if (setSelectorStuckRef.current === nextStuck) return;
    setSelectorStuckRef.current = nextStuck;
    setSetSelectorStuck(nextStuck);
  }, []);

  const handleSetSelectorLayout = useCallback((event: LayoutChangeEvent) => {
    // ScrollView 안의 콘텐츠가 공용 헤더 아래 16px에서 시작하므로 그 지점을 임계값에 포함한다.
    const threshold = event.nativeEvent.layout.y + 16;
    setSetSelectorLayout({ tab: currentTab, threshold });
    const stickyThreshold = threshold + (latestScroll.current.headerVisible ? 0 : COLLAPSIBLE_HEADER_HEIGHT);
    updateSetSelectorStuck(latestScroll.current.y >= stickyThreshold);
  }, [currentTab, updateSetSelectorStuck]);

  const handleScrollYChange = useCallback((scrollY: number, headerVisible: boolean) => {
    latestScroll.current = { headerVisible, y: scrollY };
    const stickyThreshold = setSelectorLayout
      ? setSelectorLayout.threshold + (headerVisible ? 0 : COLLAPSIBLE_HEADER_HEIGHT)
      : null;
    const nextStuck = setSelectorLayout?.tab === currentTab && stickyThreshold !== null && scrollY >= stickyThreshold;
    updateSetSelectorStuck(nextStuck);
  }, [currentTab, setSelectorLayout, updateSetSelectorStuck]);

  if ((authLoading || loading) && !data) {
    return (
      <MinionScreen refreshControl={refreshControl}>
        <MatchLoadingSkeleton preview={activeTab === 'preview'} />
      </MinionScreen>
    );
  }

  if (error && !data) {
    return (
      <MinionScreen refreshControl={refreshControl}>
        <ErrorState onRetry={refresh} />
      </MinionScreen>
    );
  }

  if (!data) return null;

  const activeSetId = selectedSetId && data.sets.some((item) => item.id === selectedSetId) ? selectedSetId : data.activeSetId ?? '';
  const availableTabs: MatchTabKey[] = ['preview', ...(data.match.status !== 'completed' ? ['live' as const] : []), ...(data.sets.length > 0 ? ['data' as const] : []), 'rating', 'video'];
  const setSelectorVisible = data.sets.length > 0 && (currentTab === 'data' || currentTab === 'rating');
  const stickySetSelectorVisible = setSelectorStuck && setSelectorLayout?.tab === currentTab;
  const navigation = (
    <MatchTabNav
      activeTab={currentTab}
      availableTabs={availableTabs}
      onSelect={setActiveTab}
      setSelector={setSelectorVisible ? <MatchSetSelector activeSetId={activeSetId} onSelect={setSelectedSetId} sets={data.sets} /> : undefined}
    />
  );

  return (
    <MinionScreen refreshControl={refreshControl}
      contentStyle={styles.content}
      onScrollYChange={handleScrollYChange}
      stickyHeader={stickySetSelectorVisible ? navigation : undefined}
      stickyHeaderReserveSpace={false}
      stickyHeaderVisible={stickySetSelectorVisible}>
      {/*
        스포일러 게이트는 목록/홈처럼 무심코 점수를 보게 되는 화면용이다. 특정 매치 상세로
        직접 들어온 사용자는 그 결과를 보려고 온 것이므로 여기서는 가리지 않고 바로 보여준다.
      */}
      <View style={styles.topBlock}>
        <MatchHeader header={data.header} match={data.match} />
      </View>
      <View
        onLayout={handleSetSelectorLayout}
        pointerEvents={stickySetSelectorVisible ? 'none' : 'auto'}
        accessibilityElementsHidden={stickySetSelectorVisible}
        importantForAccessibility={stickySetSelectorVisible ? 'no-hide-descendants' : 'auto'}
        style={styles.navigation}>
        {stickySetSelectorVisible ? <View style={{ height: 56 }} /> : navigation}
      </View>

      {currentTab === 'preview' && data.preview ? <MatchPreviewTab data={{ ...data, preview: data.preview }} /> : null}

      {currentTab === 'live' ? <LiveMatchFeed matchId={data.match.id} teamA={data.match.teamA} teamB={data.match.teamB} /> : null}

      {currentTab === 'data' ? (
        <View style={styles.dataTab}>
          {data.activeSet ? (
            <View style={styles.setDetailBlock}>
              <CompactScoreboard set={data.activeSet} />
              <MatchPlayerStatTable set={data.activeSet} />
              <MatchPlayerBuildPanel key={activeSetId} entries={data.activeSet.playerBuilds ?? []} requestedPlayerId={requestedPlayerId} />
              <SetTimelineSection players={data.players} set={data.activeSet} />
            </View>
          ) : (
            <View style={[styles.emptyBox, { borderColor: theme.border }]}>
              <Text style={{ color: theme.muted, ...fonts.medium, fontSize: 14 }}>{copyText("세트 데이터가 아직 연결되지 않았습니다.")}</Text>
            </View>
          )}
        </View>
      ) : null}

      {currentTab === 'rating' ? (
        <View style={styles.ratingTab}>
          <MatchRatingTab key={activeSetId} matchId={data.match.id} panel={data.fanRating} setId={activeSetId} />
        </View>
      ) : null}

      {currentTab === 'video' ? <MatchVideoTab matchName={data.match.name} matchVodUrl={data.matchVodUrl} vods={data.vods} /> : null}
      <ContentBanner placement="match-bottom" enabled={Boolean(data.activeSet?.playerStats.length) || [data.match.teamA, data.match.teamB].every(team => team && !/^(?:TBD|TBA|미정|미정 팀|Unknown|-)$/i.test(team.shortName.trim()) && !/^(?:TBD|TBA|미정|미정 팀|Unknown|-)$/i.test(team.name.trim()))} />
    </MinionScreen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20, paddingBottom: 0, paddingTop: 4 },
  dataTab: { gap: 16, marginTop: -20 },
  emptyBox: { borderRadius: 8, borderStyle: 'dashed', borderWidth: 1, padding: 16 },
  ratingTab: { gap: 16, marginTop: -20 },
  setDetailBlock: { gap: 20 },
  topBlock: { gap: 8 },
  navigation: { marginTop: -12, zIndex: 30 },
});
