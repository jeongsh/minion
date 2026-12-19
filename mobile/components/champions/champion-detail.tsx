import { useChampionName, useCopy } from "@/lib/i18n";
import { ContentBanner } from '@/components/ads/content-banner';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import ArrowLeftRight from 'lucide-react-native/icons/arrow-left-right';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BottomSheet } from '@/components/bottom-sheet';
import { FilterSelect } from '@/components/filter-select';
import { ChampionBuildView } from '@/components/champions/champion-build';
import { DuoView, GamesView, MatchupView, ProView, StatsView } from '@/components/champions/champion-data-tabs';
import { ErrorState } from '@/components/feedback-states';
import { MinionScreen } from '@/components/minion-screen';
import { useScreenQuery } from '@/hooks/use-screen-query';
import { useMinionTheme } from '@/hooks/use-minion-theme';
import { minionSize } from '@/constants/minion-theme';
import { resolveApiAssetUrl, type MobileChampionDetailDto } from '@/lib/api-client';

type TabKey = 'overview' | 'matchups' | 'duos' | 'pros' | 'games' | 'stats';
const TABS: { key: TabKey; label: string }[] = [
  { key: 'overview', label: '빌드' }, { key: 'matchups', label: '상대 전적' }, { key: 'duos', label: '조합' },
  { key: 'pros', label: '선수' }, { key: 'games', label: '경기' }, { key: 'stats', label: '통계' },
];

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function percent(value: number | null) {
  return value == null ? '-' : `${value.toFixed(1)}%`;
}

function buildPath(slug: string, values: Record<string, string>) {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value && value !== 'all') params.set(key, value);
  });
  const query = params.toString();
  return `/api/mobile/v1/champions/${encodeURIComponent(slug)}${query ? `?${query}` : ''}`;
}

function Loading() {
  const { theme } = useMinionTheme();
  return <View style={styles.page}><View style={styles.profile}><View style={[styles.avatar, { backgroundColor: theme.surfaceMuted }]} /><View style={styles.loadingCopy}><View style={[styles.loadingTitle, { backgroundColor: theme.surfaceMuted }]} /><View style={[styles.loadingMeta, { backgroundColor: theme.surfaceMuted }]} /></View></View><View style={[styles.loadingSummary, { backgroundColor: theme.surfaceMuted }]} /><View style={[styles.loadingTabs, { backgroundColor: theme.surfaceMuted }]} /><View style={[styles.loadingPanel, { backgroundColor: theme.surfaceMuted }]} /></View>;
}

function ProfileHeader({ data, onChampionOpen, onPositionChange }: { data: MobileChampionDetailDto; onChampionOpen: () => void; onPositionChange: (value: string) => void }) {
  const championName = useChampionName();
  const copyText = useCopy();
  const { fonts, theme } = useMinionTheme();
  const uri = resolveApiAssetUrl(data.champion.image?.url) ?? data.champion.image?.url;
  return (
    <View style={styles.profile}>
        {uri ? <Image accessibilityLabel={championName(data.champion.name)} contentFit="cover" source={{ uri }} style={styles.avatar} /> : <View style={[styles.avatar, { backgroundColor: theme.card }]} />}
        <View style={styles.profileCopy}>
          <View style={styles.nameRow}><Text numberOfLines={1} style={{ color: theme.ink, ...fonts.display, fontSize: 18, lineHeight: 25 }}>{championName(data.champion.name)}</Text><Pressable accessibilityLabel={copyText("챔피언 변경")} onPress={onChampionOpen} style={[styles.swap, { backgroundColor: theme.card }]}><ArrowLeftRight color={theme.ink} size={18} /></Pressable></View>
          <FilterSelect compact variant="web" label={copyText("포지션")} value={data.selectedPosition} options={data.positions.map((item) => ({ value: item.value, label: copyText("{0} ({1}픽)", [item.label, item.picks]) }))} onChange={onPositionChange} />
        </View>
    </View>
  );
}

function ScopeControls({ data, patch, season, tournament, setPatch, setSeason, setTournament }: {
  data: MobileChampionDetailDto;
  patch: string;
  season: string;
  tournament: string;
  setPatch: (value: string) => void;
  setSeason: (value: string) => void;
  setTournament: (value: string) => void;
}) {
  const copyText = useCopy();
  return (
    <View style={styles.scopeControls}>
      <FilterSelect compact variant="web" label={copyText("시즌")} value={season} options={data.scope.seasons.map((value) => ({ value: String(value), label: copyText("{0} 시즌", [value]) }))} onChange={setSeason} />
      <FilterSelect compact variant="web" label={copyText("대회")} value={tournament} options={[{ value: 'all', label: '전체 대회' }, ...data.scope.tournaments]} onChange={setTournament} />
      <FilterSelect compact variant="web" alignOptions="end" label={copyText("패치")} value={patch} options={[{ value: 'all', label: '전체 패치' }, ...data.scope.patches.map((value) => ({ value, label: copyText("{0} 패치", [value]) }))]} onChange={setPatch} />
    </View>
  );
}

function Summary({ data }: { data: MobileChampionDetailDto }) {
  const copyText = useCopy();
  const { fonts, theme } = useMinionTheme();
  const metrics = [
    ['픽', String(data.summary.picks)], ['밴', String(data.summary.bans)], ['픽밴률', percent(data.summary.presenceRate)],
    ['승률', percent(data.summary.winRate)], ['전적', `${data.summary.wins}-${data.summary.losses}`],
  ];
  return (
    <View style={[styles.summary, { borderColor: theme.border }]}>
      <View style={[styles.summaryHeader, { backgroundColor: theme.card }]}>{metrics.map(([label]) => <Text key={label} style={{ color: theme.muted, flex: 1, ...fonts.regular, fontSize: 13, lineHeight: 18, textAlign: 'center' }}>{copyText(label)}</Text>)}</View>
      <View style={styles.summaryValues}>{metrics.map(([label, value], index) => <View key={label} style={[styles.summaryValue, index > 0 && { borderLeftColor: theme.border, borderLeftWidth: StyleSheet.hairlineWidth }]}><Text numberOfLines={1} style={{ color: theme.ink, ...fonts.medium, fontSize: 15, lineHeight: 20 }}>{value}</Text></View>)}</View>
    </View>
  );
}

function TabNav({ active, data, onSelect }: { active: TabKey; data: MobileChampionDetailDto; onSelect: (tab: TabKey) => void }) {
  const copyText = useCopy();
  const { fonts, theme } = useMinionTheme();
  const tabs = TABS.filter((tab) => tab.key !== 'duos' || data.selectedPosition === 'BOT' || data.selectedPosition === 'SUP');
  return (
    <View style={styles.tabRail}>
      <View style={[styles.tabShell, { backgroundColor: theme.card }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
          {tabs.map((tab) => {
            const selected = active === tab.key;
            return (
              <Pressable
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                key={tab.key}
                onPress={() => onSelect(tab.key)}
                style={[styles.tab, { backgroundColor: selected ? theme.ink : 'transparent', borderColor: selected ? theme.ink : 'transparent' }]}
              >
                <Text numberOfLines={1} style={{ color: selected ? theme.surface : theme.muted, ...fonts.medium, fontSize: 13, lineHeight: 20 }}>{copyText(tab.label)}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
}

export function ChampionDetail() {
  const championName = useChampionName();
  const copyText = useCopy();
  const params = useLocalSearchParams<{ championSlug: string; season?: string; tournament?: string; patch?: string; position?: string; tab?: string }>();
  const router = useRouter();
  const { fonts, theme } = useMinionTheme();
  const slug = first(params.championSlug) ?? '';
  const initialTab = TABS.some((tab) => tab.key === first(params.tab)) ? first(params.tab) as TabKey : 'overview';
  const [gamePage, setGamePage] = useState(1);
  const [tab, setTab] = useState<TabKey>(initialTab);
  const [season, setSeason] = useState(first(params.season) ?? '');
  const [tournament, setTournament] = useState(first(params.tournament) ?? 'all');
  const [patch, setPatch] = useState(first(params.patch) ?? 'all');
  const [position, setPosition] = useState(first(params.position) ?? '');
  const [championOpen, setChampionOpen] = useState(false);
  const path = useMemo(() => buildPath(slug, { season, tournament, patch, position, tab, view: 'paged', page: String(gamePage) }), [patch, position, season, slug, tournament, tab, gamePage]);
  const { data, error, loading, refresh, refreshControl } = useScreenQuery<MobileChampionDetailDto>(path, { enabled: Boolean(slug), staleTimeMs: 30_000 });
  useEffect(() => { if (tab === 'duos' && data && data.selectedPosition !== 'BOT' && data.selectedPosition !== 'SUP') setTab('stats'); }, [data, tab]);

  if (loading && !data) return <MinionScreen refreshControl={refreshControl}><Loading /></MinionScreen>;
  if (error && !data) return <MinionScreen refreshControl={refreshControl}><ErrorState onRetry={refresh} title={error} /></MinionScreen>;
  if (!data) return <MinionScreen refreshControl={refreshControl}><ErrorState onRetry={refresh} title={copyText("챔피언 정보를 찾을 수 없습니다.")} /></MinionScreen>;

  const scope = data.scope;
  const effectiveSeason = season || String(scope.season);
  const effectivePosition = position || data.selectedPosition;
  const view = tab === 'overview' ? <ChampionBuildView build={data.build} />
    : tab === 'matchups' ? <MatchupView rows={data.matchups} />
      : tab === 'duos' ? <DuoView rows={data.duos} />
        : tab === 'pros' ? <ProView rows={data.pros} />
          : tab === 'games' ? <GamesView rows={data.games} pagination={data.gamesPagination} onPage={setGamePage} />
            : <StatsView stats={data.stats} totalGames={data.summary.picks} />;

  const navigateChampion = (nextSlug: string) => {
    setChampionOpen(false);
    const query = new URLSearchParams();
    if (effectiveSeason) query.set('season', effectiveSeason);
    if (tournament !== 'all') query.set('tournament', tournament);
    if (patch !== 'all') query.set('patch', patch);
    if (effectivePosition) query.set('position', effectivePosition);
    if (tab !== 'overview') query.set('tab', tab);
    router.replace(`/champions/${nextSlug}${query.toString() ? `?${query}` : ''}` as never);
  };

  return (
    <MinionScreen refreshControl={refreshControl}>
      <View style={styles.page}>
        <ProfileHeader data={data} onChampionOpen={() => setChampionOpen(true)} onPositionChange={setPosition} />
        <ScopeControls data={data} patch={patch} season={effectiveSeason} tournament={tournament} setPatch={setPatch} setSeason={setSeason} setTournament={setTournament} />
        <Summary data={data} />
        <ContentBanner placement="champion-detail-1" enabled={true} suspended={championOpen} />
        <TabNav active={tab} data={data} onSelect={next => { setGamePage(1); setTab(next); }} />
        {view}
        <ContentBanner placement="champion-detail-2" enabled={true} suspended={championOpen} />
      </View>
      <BottomSheet onClose={() => setChampionOpen(false)} open={championOpen} scrollable title={copyText("챔피언 선택")}>
        <View style={styles.championGrid}>{data.champions.map((champion) => {
          const uri = resolveApiAssetUrl(champion.image?.url) ?? champion.image?.url;
          return <Pressable key={champion.id} onPress={() => navigateChampion(champion.slug)} style={styles.championChoice}>{uri ? <Image contentFit="cover" source={{ uri }} style={styles.championFace} /> : null}<Text numberOfLines={1} style={{ color: theme.ink, ...fonts.medium, fontSize: 13, lineHeight: 18 }}>{championName(champion.name)}</Text></Pressable>;
        })}</View>
      </BottomSheet>
    </MinionScreen>
  );
}

const styles = StyleSheet.create({
  page: { gap: 16, paddingTop: 8 },
  profile: { alignItems: 'center', flex: 1, flexDirection: 'row', gap: 11, minWidth: 0 },
  avatar: { borderRadius: 12, height: 56, width: 56 },
  profileCopy: { flex: 1, minWidth: 0 },
  nameRow: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  swap: { alignItems: 'center', borderRadius: 10, height: minionSize.control, justifyContent: 'center', width: 40 },
  scopeControls: { flexDirection: 'row', gap: 6 },
  summary: { borderRadius: 8, borderWidth: 1, overflow: 'hidden' },
  summaryHeader: { alignItems: 'center', flexDirection: 'row', height: 32 },
  summaryValues: { flexDirection: 'row', height: 44 },
  summaryValue: { alignItems: 'center', flex: 1, justifyContent: 'center', minWidth: 0, paddingHorizontal: 2 },
  tabRail: { paddingVertical: 8 },
  tabShell: { borderRadius: 12, height: minionSize.control, padding: 3 },
  tabs: { gap: 4, minWidth: '100%' },
  tab: { alignItems: 'center', borderRadius: 8, borderWidth: 1, flex: 1, height: minionSize.control - 6, justifyContent: 'center', minWidth: 62, paddingHorizontal: 8 },
  championGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  championChoice: { alignItems: 'center', gap: 4, paddingVertical: 4, width: '18%' },
  championFace: { borderRadius: 7, height: 40, width: 40 },
  loadingCopy: { flex: 1, gap: 8 },
  loadingTitle: { borderRadius: 5, height: 20, width: 96 },
  loadingMeta: { borderRadius: 4, height: 14, width: 72 },
  loadingSummary: { borderRadius: 8, height: 78 },
  loadingTabs: { borderRadius: 12, height: minionSize.control },
  loadingPanel: { borderRadius: 8, height: 420 },
});
