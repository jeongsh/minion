import { useLocale } from 'use-intl';
import { useChampionName, useCopy } from "@/lib/i18n";
import { ContentBanner } from '@/components/ads/content-banner';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import Search from 'lucide-react-native/icons/search';
import SlidersHorizontal from 'lucide-react-native/icons/sliders-horizontal';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';

import { BottomSheet } from '@/components/bottom-sheet';
import { ErrorState } from '@/components/feedback-states';
import { FilterSelect } from '@/components/filter-select';
import { MinionScreen } from '@/components/minion-screen';
import { useScreenQuery } from '@/hooks/use-screen-query';
import { useMinionTheme } from '@/hooks/use-minion-theme';
import { resolveApiAssetUrl, type MobileChampionPosition, type MobileChampionsDto } from '@/lib/api-client';
import { gridAutoFill } from '@/lib/grid-auto-fill';

const POSITION_OPTIONS: { value: MobileChampionPosition | 'all'; label: string }[] = [
  { value: 'all', label: '전체' }, { value: 'TOP', label: 'TOP' }, { value: 'JGL', label: 'JGL' },
  { value: 'MID', label: 'MID' }, { value: 'BOT', label: 'BOT' }, { value: 'SUP', label: 'SUP' },
];
const SORT_OPTIONS: { value: MobileChampionsDto['selected']['sort']; label: string }[] = [
  { value: 'presence', label: '픽밴률순' }, { value: 'picks', label: '픽순' }, { value: 'bans', label: '밴순' },
  { value: 'winRate', label: '승률순' }, { value: 'name', label: '이름순' },
];

function qs(values: Record<string, string>) {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value && value !== 'all' && !(key === 'sort' && value === 'presence')) params.set(key, value);
  });
  const query = params.toString();
  return `/api/mobile/v1/champions${query ? `?${query}` : ''}`;
}

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function Choice({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) {
  const copyText = useCopy();
  const { fonts, theme } = useMinionTheme();
  return (
    <Pressable onPress={onPress} style={[styles.choice, { backgroundColor: active ? theme.ink : theme.card }]}>
      <Text style={{ color: active ? theme.surface : theme.muted, ...fonts.medium, fontSize: 13, lineHeight: 20 }}>{copyText(label)}</Text>
    </Pressable>
  );
}

function FilterSection({ label, children }: { label: string; children: React.ReactNode }) {
  const copyText = useCopy();
  const { fonts, theme } = useMinionTheme();
  return (
    <View style={styles.filterSection}>
      <Text style={{ color: theme.muted, ...fonts.medium, fontSize: 13, lineHeight: 20 }}>{copyText(label)}</Text>
      <View style={styles.choiceGrid}>{children}</View>
    </View>
  );
}

function DirectorySkeleton() {
  const { theme } = useMinionTheme();
  const { columns, cellWidth, wide } = championGrid(useWindowDimensions().width);
  return (
    <View style={styles.page}>
      <View style={styles.topRow}><View style={[styles.skeletonCount, { backgroundColor: theme.surfaceMuted }]} /><View style={[styles.skeletonFilter, { backgroundColor: theme.surfaceMuted }]} /></View>
      <View style={styles.toolbar}><View style={[styles.skeletonToolbar, { backgroundColor: theme.surfaceMuted, flex: 1 }]} /><View style={[styles.skeletonToolbar, { backgroundColor: theme.surfaceMuted, width: 128 }]} /></View>
      <View style={styles.grid}>{Array.from({ length: columns * 4 }, (_, index) => <View key={index} style={[styles.skeletonItem, { width: cellWidth }]}><View style={[styles.face, wide && styles.faceWide, { backgroundColor: theme.surfaceMuted }]} /><View style={[styles.skeletonName, { backgroundColor: theme.surfaceMuted }]} /></View>)}</View>
    </View>
  );
}

function championGrid(width: number) {
  const wide = width >= 640;
  const { columns, itemWidth } = gridAutoFill(Math.max(0, width - 32), Math.min(64, Math.max(56, width * 0.15)), 8);
  return { columns, cellWidth: itemWidth, wide };
}

export function ChampionDirectory() {
  const championName = useChampionName();
  const locale = useLocale();
  const copyText = useCopy();
  const router = useRouter();
  const routeParams = useLocalSearchParams<{ position?: string; sort?: string; q?: string; season?: string; tournament?: string; patch?: string }>();
  const { width } = useWindowDimensions();
  const { fonts, theme } = useMinionTheme();
  const initialPosition = POSITION_OPTIONS.some((option) => option.value === first(routeParams.position)) ? first(routeParams.position) as MobileChampionPosition : 'all';
  const initialSort = SORT_OPTIONS.some((option) => option.value === first(routeParams.sort)) ? first(routeParams.sort) as MobileChampionsDto['selected']['sort'] : 'presence';
  const [position, setPosition] = useState<MobileChampionPosition | 'all'>(initialPosition);
  const [sort, setSort] = useState<MobileChampionsDto['selected']['sort']>(initialSort);
  const [query, setQuery] = useState(first(routeParams.q) ?? '');
  const [committedQuery, setCommittedQuery] = useState(first(routeParams.q) ?? '');
  const [season, setSeason] = useState(first(routeParams.season) ?? '');
  const [tournament, setTournament] = useState(first(routeParams.tournament) ?? 'all');
  const [patch, setPatch] = useState(first(routeParams.patch) ?? 'all');
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  useEffect(() => {
    const timeout = setTimeout(() => setCommittedQuery(query.trim()), 250);
    return () => clearTimeout(timeout);
  }, [query]);
  const path = useMemo(() => qs({ season, tournament, patch }), [patch, season, tournament]);
  const { data, error, loading, refresh, refreshControl } = useScreenQuery<MobileChampionsDto>(path, { staleTimeMs: 30_000, cancelOnUnused: true });
  // The response already contains the default season's data. Keep it separate
  // from the requested filter so resolving that default does not fetch again.
  const effectiveSeason = season || String(data?.scope.season ?? '');
  const items = useMemo(() => {
    const normalizedQuery = committedQuery.toLocaleLowerCase('ko-KR');
    return [...(data?.items ?? [])]
      .filter((champion) => position === 'all' || champion.positions.includes(position))
      .filter((champion) => !normalizedQuery || `${championName(champion.name)} ${championName(champion.name)} ${champion.slug}`.toLocaleLowerCase('ko-KR').includes(normalizedQuery))
      .sort((left, right) => {
        if (sort === 'picks') return right.picks - left.picks || right.bans - left.bans;
        if (sort === 'bans') return right.bans - left.bans || right.picks - left.picks;
        if (sort === 'winRate') return (right.winRate ?? -1) - (left.winRate ?? -1) || right.picks - left.picks;
        if (sort === 'name') return championName(left.name).localeCompare(championName(right.name), locale);
        return (right.presenceRate ?? -1) - (left.presenceRate ?? -1) || right.picks - left.picks;
      });
  }, [championName, committedQuery, data?.items, locale, position, sort]);

  if (loading && !data) return <MinionScreen refreshControl={refreshControl}><DirectorySkeleton /></MinionScreen>;
  if (error && !data) return <MinionScreen refreshControl={refreshControl}><ErrorState onRetry={refresh} title={error} /></MinionScreen>;

  // 웹: repeat(auto-fill, minmax(clamp(3.5rem, 15vw, 4rem), 1fr)), gap-x-2, gap-y-2 sm:gap-y-3
  const { columns, cellWidth, wide } = championGrid(width);
  const sortLabel = SORT_OPTIONS.find((option) => option.value === sort)?.label ?? copyText('픽밴률순');
  const scope = data?.scope;
  const detailQuery = qs({ season: effectiveSeason, tournament, patch }).replace('/api/mobile/v1/champions', '');
  const rows = Array.from({ length: Math.ceil(items.length / columns) }, (_, index) => items.slice(index * columns, (index + 1) * columns));

  return (
    <MinionScreen listFooter={<ContentBanner placement="champion-directory-1" enabled={items.length > 0 && !query} suspended={filterOpen || sortOpen} />} refreshControl={refreshControl} virtualList={rows.length ? {
      accessibilityLabel: copyText('챔피언 목록'),
      data: rows,
      initialNumToRender: 8,
      keyExtractor: (row) => row.map((champion) => champion.id).join(':'),
      maxToRenderPerBatch: 6,
      rowGap: wide ? 12 : 8,
      renderItem: ({ item: row }) => <View style={styles.virtualRow}>{row.map((champion) => (
        <Pressable accessibilityRole="link" key={champion.id} onPress={() => router.push(`/champions/${champion.slug}${detailQuery}` as never)} style={({ pressed }) => [styles.champion, wide && styles.championWide, { width: cellWidth, backgroundColor: pressed ? theme.cardHover : 'transparent' }]}>
          {champion.image?.url ? <Image accessibilityLabel={championName(champion.name)} contentFit="cover" source={{ uri: resolveApiAssetUrl(champion.image.url) ?? champion.image.url }} style={[styles.face, wide && styles.faceWide]} transition={100} /> : <View style={[styles.face, wide && styles.faceWide, { backgroundColor: theme.card }]} />}
          <Text numberOfLines={1} style={{ color: theme.ink, ...fonts.medium, fontSize: 13, lineHeight: 18, maxWidth: cellWidth }}>{championName(champion.name)}</Text>
        </Pressable>
      ))}</View>,
    } : undefined}>
      <View style={styles.page}>
        <View style={styles.topRow}>
          <Text style={{ color: theme.muted, ...fonts.medium, fontSize: 14, lineHeight: 20 }}>{items.length}{copyText("개")}</Text>
          <Pressable onPress={() => setFilterOpen(true)} style={[styles.filterButton, { borderColor: theme.border }]}>
            <SlidersHorizontal color={theme.ink} size={17} />
            <Text style={{ color: theme.ink, ...fonts.medium, fontSize: 14, lineHeight: 20 }}>{copyText("필터")}</Text>
          </Pressable>
        </View>
        <View style={styles.toolbar}>
          <View style={[styles.search, { backgroundColor: theme.card }]}>
            <Search color={theme.muted} size={17} />
            <TextInput accessibilityLabel={copyText("챔피언 검색")} onChangeText={setQuery} placeholder={copyText("챔피언 검색")} placeholderTextColor={theme.muted} returnKeyType="search" style={[styles.searchInput, { color: theme.ink, ...fonts.regular }]} value={query} />
          </View>
          <Pressable accessibilityLabel={copyText("정렬 선택")} onPress={() => setSortOpen(true)} style={[styles.sortButton, { backgroundColor: theme.card }]}>
            <Text numberOfLines={1} style={{ color: theme.ink, ...fonts.medium, fontSize: 14, lineHeight: 20 }}>{copyText(sortLabel)}</Text>
            <ChevronDown color={theme.muted} size={16} />
          </Pressable>
        </View>
        {!items.length ? (
          <View style={styles.empty}><Text style={{ color: theme.ink, ...fonts.medium, fontSize: 16, lineHeight: 24 }}>{copyText("챔피언을 찾지 못했습니다.")}</Text><Text style={{ color: theme.muted, ...fonts.regular, fontSize: 14, lineHeight: 22, marginTop: 4 }}>{copyText("필터나 검색어를 바꿔보세요.")}</Text></View>
        ) : null}
      </View>
      <BottomSheet contentStyle={styles.sheet} onClose={() => setFilterOpen(false)} open={filterOpen} scrollable title={copyText("챔피언 필터")}>
        <FilterSection label={copyText("포지션")}>{POSITION_OPTIONS.map((option) => <Choice active={position === option.value} key={option.value} label={option.label} onPress={() => setPosition(option.value)} />)}</FilterSection>
        {scope ? <>
          <View style={styles.filterSection}>
            <Text style={{ color: theme.muted, ...fonts.medium, fontSize: 13, lineHeight: 20 }}>{copyText("통계 범위")}</Text>
            <FilterSelect compact inlineOptions variant="web" label={copyText("시즌")} value={effectiveSeason} options={scope.seasons.map((value) => ({ value: String(value), label: copyText("{0} 시즌", [value]) }))} onChange={setSeason} />
            <FilterSelect compact inlineOptions variant="web" label={copyText("대회")} value={tournament} options={[{ value: 'all', label: '전체 대회' }, ...scope.tournaments]} onChange={setTournament} />
            <FilterSelect compact inlineOptions variant="web" label={copyText("패치")} value={patch} options={[{ value: 'all', label: '전체 패치' }, ...scope.patches.map((value) => ({ value, label: copyText("{0} 패치", [value]) }))]} onChange={setPatch} />
          </View>
        </> : null}
      </BottomSheet>
      <BottomSheet contentStyle={styles.sheet} onClose={() => setSortOpen(false)} open={sortOpen} title={copyText("정렬")}>
        <View style={styles.sortList}>{SORT_OPTIONS.map((option) => <Pressable key={option.value} onPress={() => { setSort(option.value); setSortOpen(false); }} style={[styles.sortOption, { backgroundColor: sort === option.value ? theme.card : 'transparent' }]}><Text style={{ color: theme.ink, ...fonts.medium, fontSize: 14, lineHeight: 21 }}>{copyText(option.label)}</Text></Pressable>)}</View>
      </BottomSheet>
    </MinionScreen>
  );
}

const styles = StyleSheet.create({
  page: { paddingTop: 8 },
  topRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', minHeight: 44 },
  filterButton: { alignItems: 'center', borderRadius: 12, borderWidth: 1, flexDirection: 'row', gap: 7, minHeight: 44, paddingHorizontal: 12 },
  toolbar: { flexDirection: 'row', gap: 8, marginBottom: 16, marginTop: 8 },
  search: { alignItems: 'center', borderRadius: 12, flex: 1, flexDirection: 'row', gap: 9, height: 40, minWidth: 0, paddingHorizontal: 12 },
  searchInput: { flex: 1, fontSize: 14, height: 40, lineHeight: 20, minWidth: 0, padding: 0 },
  sortButton: { alignItems: 'center', borderRadius: 12, flexDirection: 'row', gap: 6, height: 40, justifyContent: 'space-between', paddingHorizontal: 11, width: 128 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  virtualRow: { flexDirection: 'row', gap: 8 },
  champion: { alignItems: 'center', borderRadius: 12, gap: 4, paddingBottom: 5, paddingTop: 4 },
  championWide: { gap: 6, paddingBottom: 8, paddingTop: 8 },
  face: { borderRadius: 8, height: 48, width: 48 },
  faceWide: { height: 56, width: 56 },
  empty: { alignItems: 'center', justifyContent: 'center', minHeight: 256, paddingHorizontal: 20 },
  sheet: { gap: 20 },
  filterSection: { gap: 8 },
  choiceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { alignItems: 'center', borderRadius: 12, justifyContent: 'center', minHeight: 40, minWidth: '30%', paddingHorizontal: 12 },
  sortList: { gap: 4 },
  sortOption: { borderRadius: 10, justifyContent: 'center', minHeight: 44, paddingHorizontal: 12 },
  skeletonCount: { borderRadius: 4, height: 14, width: 40 },
  skeletonFilter: { borderRadius: 12, height: 44, width: 76 },
  skeletonToolbar: { borderRadius: 12, height: 40 },
  skeletonItem: { alignItems: 'center', gap: 5, paddingVertical: 4 },
  skeletonName: { borderRadius: 4, height: 12, width: 46 },
});
