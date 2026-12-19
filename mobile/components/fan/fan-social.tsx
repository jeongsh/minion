import { useCopy } from "@/lib/i18n";
import type { FanMediaPaging } from '@/components/fan/use-fan-media';
import { Image } from 'expo-image';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FanEmpty, FanOwnerTabs, InstagramGlyph, buildFanOwnerTabs } from '@/components/fan/fan-shared';
import { FanInstagramModal } from '@/components/fan/fan-instagram-modal';
import { useMinionTheme } from '@/hooks/use-minion-theme';
import { resolveApiAssetUrl, type MobileTeamDetailDto } from '@/lib/api-client';

type SocialItem = MobileTeamDetailDto['social'][number];

export function FanSocial({ items, teamName, paging }: { items: SocialItem[]; teamName: string; paging?: FanMediaPaging }) {
  const copyText = useCopy();
  const { fonts, theme } = useMinionTheme();
  const [localActiveKey, setActiveKey] = useState('all');
  const activeKey = paging?.owner ?? localActiveKey;
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [visibleCount, setVisibleCount] = useState(15);
  const tabs = useMemo(() => buildFanOwnerTabs(items, teamName), [items, teamName]);
  const filtered = paging || activeKey === 'all' ? items : items.filter((item) => item.ownerName === activeKey);
  const visible = paging ? filtered : filtered.slice(0, visibleCount);
  const rows = Array.from({ length: Math.ceil(visible.length / 3) }, (_, rowIndex) => visible.slice(rowIndex * 3, rowIndex * 3 + 3));

  return (
    <View style={styles.page}>
      <View style={styles.tabsWrap}><FanOwnerTabs activeKey={activeKey} onChange={(key) => { if (paging) paging.onOwner(key); else setActiveKey(key); setVisibleCount(15); }} tabs={paging?.tabs ?? tabs} /></View>
      {filtered.length ? (
        <>
        <View accessibilityLabel={copyText("소셜 피드")} style={[styles.grid, { backgroundColor: '#000000' }]}>
          {rows.map((row, rowIndex) => (
            <View key={row[0]?.id ?? rowIndex} style={styles.gridRow}>
              {row.map((item, columnIndex) => {
                const imageUrl = resolveApiAssetUrl(item.image?.url);
                const index = rowIndex * 3 + columnIndex;
                return (
                  <Pressable accessibilityLabel={copyText("{0} Instagram 게시물 열기", [item.ownerName])} key={item.id} onPress={() => setOpenIndex(index)} style={[styles.post, { backgroundColor: theme.surfaceMuted }]}>
                    {imageUrl ? <Image contentFit="cover" source={{ uri: imageUrl }} style={StyleSheet.absoluteFill} transition={120} /> : <InstagramGlyph color={theme.muted} size={30} />}
                    <InstagramGlyph color="#ffffff" size={16} style={styles.instagramIcon} />
                  </Pressable>
                );
              })}
              {Array.from({ length: 3 - row.length }, (_, index) => <View key={`empty-${index}`} style={styles.gridPlaceholder} />)}
            </View>
          ))}
        </View>
        {(paging ? paging.hasMore : visibleCount < filtered.length) ? <Pressable disabled={paging?.loading} onPress={() => paging ? paging.onMore() : setVisibleCount((count) => Math.min(filtered.length, count + 15))} style={[styles.moreButton, { borderColor: theme.border }]}><Text style={{ color: theme.text, ...fonts.medium, fontSize: 13 }}>{copyText("게시물 더 보기")}</Text></Pressable> : filtered.length > 15 ? <Text style={[styles.complete, { color: theme.muted, ...fonts.medium }]}>{copyText("모든 게시물을 확인했습니다.")}</Text> : null}
        </>
      ) : <FanEmpty>{copyText("아직 새 게시물이 없습니다.")}</FanEmpty>}
      {openIndex !== null ? <FanInstagramModal items={filtered} onClose={() => setOpenIndex(null)} startIndex={openIndex} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: 1 },
  gridPlaceholder: { aspectRatio: 3 / 4, flex: 1 },
  gridRow: { flexDirection: 'row', gap: 1 },
  instagramIcon: { position: 'absolute', right: 10, top: 10 },
  complete: { fontSize: 13, paddingVertical: 24, textAlign: 'center' },
  moreButton: { alignItems: 'center', borderRadius: 12, borderWidth: 1, justifyContent: 'center', marginTop: 16, minHeight: 44 },
  page: { paddingHorizontal: 16, paddingVertical: 20 },
  post: { alignItems: 'center', aspectRatio: 3 / 4, flex: 1, justifyContent: 'center', overflow: 'hidden' },
  tabsWrap: { marginBottom: 16 },
});
