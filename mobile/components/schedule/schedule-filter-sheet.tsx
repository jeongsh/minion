import { useLocale } from 'use-intl';
import { useCopy } from "@/lib/i18n";
import { Image } from 'expo-image';
import Eye from 'lucide-react-native/icons/eye';
import EyeOff from 'lucide-react-native/icons/eye-off';
import { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { TeamLogo } from '@/components/data/team-logo';
import { FilterSelect } from '@/components/filter-select';
import { BottomSheet } from '@/components/bottom-sheet';
import { SCHEDULE_SEGMENTS, type ScheduleSegmentKey } from '@/constants/schedule-segments';
import { useMinionTheme } from '@/hooks/use-minion-theme';
import { resolveApiAssetUrl, type MobileTeamSummary } from '@/lib/api-client';
import { gridAutoFill } from '@/lib/grid-auto-fill';
import { currentKSTMonthYear } from '@/lib/schedule-dates';
import { useSpoilerFree } from '@/providers/spoiler-free-provider';

const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);

export type ScheduleFilterState = {
  segment: ScheduleSegmentKey | 'all';
  teamId: string;
  month: number;
  year: number;
};

export function ScheduleFilterSheet({
  filter,
  onApply,
  onClose,
  open,
  teams,
  years,
}: {
  filter: ScheduleFilterState;
  onApply: (next: ScheduleFilterState) => void;
  onClose: () => void;
  open: boolean;
  teams: MobileTeamSummary[];
  years: number[];
}) {
  const locale = useLocale();
  const copyText = useCopy();
  const { fonts, theme } = useMinionTheme();
  const { enabled: spoilerFreeEnabled, toggle: toggleSpoilerFree } = useSpoilerFree();
  const { width: windowWidth } = useWindowDimensions();
  const teamOptions = teams.filter((team) => team.isLckTeam !== false).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
  // 다이얼로그 본문 padding(16px 양쪽) 뺀 실제 그리드 폭. 웹의 auto-fill 그리드와 동일한 공식을 씀.
  const gridWidth = windowWidth - 32;
  const segmentGrid = gridAutoFill(gridWidth, 46, 8);
  const teamGrid = gridAutoFill(gridWidth, 44, 8);

  function choose(patch: Partial<ScheduleFilterState>) {
    onApply({ ...filter, ...patch });
    onClose();
  }

  return (
    <BottomSheet onClose={onClose} open={open} title={copyText("일정 필터")}>
      <View style={styles.yearMonthRow}>
        <FilterSelect
          variant="web"
          disabled={!open}
          label={copyText("연도")}
          onChange={(value) => onApply({ ...filter, year: Number(value) })}
          options={years.map((year) => ({ label: String(year), value: String(year) }))}
          value={String(filter.year)}
        />
        <FilterSelect
          variant="web"
          disabled={!open}
          label={copyText("월")}
          onChange={(value) => onApply({ ...filter, month: Number(value) })}
          options={MONTHS.map((month) => ({ label: new Date(2020, month - 1).toLocaleDateString(locale, { month: 'long' }), value: String(month) }))}
          value={String(filter.month)}
        />
      </View>

      <FilterGroup title={copyText("대회")}>
        <View style={styles.grid}>
          {SCHEDULE_SEGMENTS.map((segment) =>
            segment.key === 'all' ? (
              <PlainFilterChip active={filter.segment === 'all'} key={segment.key} label={copyText("전체")} onPress={() => choose({ segment: 'all' })} width={segmentGrid.itemWidth} />
            ) : (
              <IconFilterChip
                active={filter.segment === segment.key}
                aspect={segment.logoAspect ?? 1.4}
                key={segment.key}
                label={segment.label}
                logo={segment.logo ?? resolveApiAssetUrl(segment.logoPath) ?? undefined}
                onPress={() => choose({ segment: segment.key as ScheduleSegmentKey })}
                width={segmentGrid.itemWidth}
              />
            ),
          )}
        </View>
      </FilterGroup>

      <FilterGroup title={copyText("팀")}>
        <View style={styles.grid}>
          <PlainFilterChip active={filter.teamId === 'all'} label={copyText("전체")} onPress={() => choose({ teamId: 'all' })} width={teamGrid.itemWidth} />
          {teamOptions.map((team) => (
            <TeamFilterChip active={filter.teamId === team.id} key={team.id} onPress={() => choose({ teamId: team.id })} team={team} width={teamGrid.itemWidth} />
          ))}
        </View>
      </FilterGroup>

      <View style={[styles.spoilerRow, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.spoilerLabel, { color: theme.ink, ...fonts.medium }]}>{copyText("경기 결과 스포방지")}</Text>
        <Pressable
          accessibilityLabel={copyText("스포방지 {0}", [copyText(spoilerFreeEnabled ? '끄기' : '켜기')])}
          accessibilityState={{ selected: spoilerFreeEnabled }}
          onPress={toggleSpoilerFree}
          style={[
            styles.spoilerToggle,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}>
          {spoilerFreeEnabled ? <EyeOff color={theme.text} size={16} strokeWidth={1.8} /> : <Eye color={theme.text} size={16} strokeWidth={1.8} />}
          <Text style={[styles.spoilerToggleText, { color: theme.text, ...fonts.medium }]}>
            {copyText("스포방지")} {spoilerFreeEnabled ? 'ON' : 'OFF'}
          </Text>
        </Pressable>
      </View>

      <Pressable
        onPress={() => {
          const defaults = currentKSTMonthYear();
          onApply({ month: defaults.month, segment: 'all', teamId: 'all', year: defaults.year });
          onClose();
        }}
        style={[styles.resetButton, { backgroundColor: theme.ink }]}>
        <Text style={[styles.resetButtonText, { color: theme.surface, ...fonts.medium }]}>{copyText("필터 초기화")}</Text>
      </Pressable>
    </BottomSheet>
  );
}

function FilterGroup({ children, title }: { children: ReactNode; title: string }) {
  const copyText = useCopy();
  const { fonts, theme } = useMinionTheme();
  return (
    <View style={styles.filterGroup}>
      <Text style={[styles.filterGroupTitle, { color: theme.muted, ...fonts.medium }]}>{copyText(title)}</Text>
      {children}
    </View>
  );
}

function PlainFilterChip({ active, label, onPress, width }: { active: boolean; label: string; onPress: () => void; width: number }) {
  const copyText = useCopy();
  const { fonts, theme } = useMinionTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.plainChip,
        { width },
        active ? { backgroundColor: theme.ink, borderColor: theme.ink } : { backgroundColor: theme.card, borderColor: theme.border },
      ]}>
      <Text style={[styles.plainChipText, { color: active ? theme.surface : theme.ink, ...fonts.medium }]}>{copyText(label)}</Text>
    </Pressable>
  );
}

function IconFilterChip({ active, aspect, label, logo, onPress, width }: { active: boolean; aspect: number; label: string; logo?: number | string; onPress: () => void; width: number }) {
  const copyText = useCopy();
  const { theme } = useMinionTheme();
  const iconWidth = Math.min(34, 20 * aspect);
  return (
    <Pressable
      accessibilityLabel={copyText("{0} 선택", [copyText(label)])}
      onPress={onPress}
      style={[styles.iconChip, { width }, active ? { backgroundColor: theme.ink, borderColor: theme.ink } : { backgroundColor: theme.card, borderColor: theme.border }]}>
      {logo ? <Image contentFit="contain" source={logo} style={{ height: 20, width: iconWidth }} tintColor={active ? theme.surface : theme.muted} /> : null}
    </Pressable>
  );
}

function TeamFilterChip({ active, onPress, team, width }: { active: boolean; onPress: () => void; team: MobileTeamSummary; width: number }) {
  const copyText = useCopy();
  const { theme } = useMinionTheme();

  return (
    <Pressable
      accessibilityLabel={team.shortName || copyText(team.name)}
      onPress={onPress}
      style={[styles.iconChip, { width }, active ? { backgroundColor: theme.ink, borderColor: theme.ink } : { backgroundColor: theme.card, borderColor: theme.border }]}>
      {active && team.logoDark?.url ? (
        <Image contentFit="contain" source={{ uri: resolveApiAssetUrl(team.logoDark.url) ?? undefined }} style={styles.teamChipLogo} />
      ) : (
        <TeamLogo plain size={28} team={team} themeAware />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  filterGroup: { marginTop: 16 },
  filterGroupTitle: { fontSize: 13, lineHeight: 19.5, marginBottom: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  iconChip: { alignItems: 'center', borderRadius: 12, borderWidth: 1, height: 40, justifyContent: 'center' },
  plainChip: { alignItems: 'center', borderRadius: 12, borderWidth: 1, height: 40, justifyContent: 'center', paddingHorizontal: 8 },
  plainChipText: { fontSize: 13, lineHeight: 19.5, textAlign: 'center' },
  resetButton: { alignItems: 'center', borderRadius: 8, justifyContent: 'center', marginTop: 16, minHeight: 44, paddingHorizontal: 12 },
  resetButtonText: { fontSize: 13, lineHeight: 19.5 },
  spoilerLabel: { fontSize: 14, lineHeight: 20 },
  spoilerRow: { alignItems: 'center', borderRadius: 12, borderWidth: 1, flexDirection: 'row', justifyContent: 'space-between', marginTop: 16, paddingHorizontal: 12, paddingVertical: 10 },
  spoilerToggle: { alignItems: 'center', borderRadius: 999, borderWidth: 1, flexDirection: 'row', gap: 6, paddingHorizontal: 12, paddingVertical: 6 },
  spoilerToggleText: { fontSize: 13, lineHeight: 19.5 },
  teamChipLogo: { height: 28, width: 28 },
  yearMonthRow: { flexDirection: 'row', gap: 8, zIndex: 30 },
});
