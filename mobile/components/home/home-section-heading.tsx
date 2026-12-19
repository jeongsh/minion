import { useCopy } from "@/lib/i18n";
import { useRouter } from 'expo-router';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { minionSpace, minionType } from '@/constants/minion-design';
import { useMinionTheme } from '@/hooks/use-minion-theme';

export function HomeSectionHeading({ action, href, title }: { action?: () => void; href?: string; title: string }) {
  const copyText = useCopy();
  const router = useRouter();
  const { fonts, theme } = useMinionTheme();
  const { width } = useWindowDimensions();
  const titleStyle = minionType('home-section', fonts, width);

  return (
    <View style={styles.row}>
      <Text accessibilityRole="header" style={[styles.title, titleStyle, { color: theme.ink }]}>{copyText(title)}</Text>
      {action || href ? (
        <Pressable accessibilityRole="link" onPress={action ?? (() => router.navigate(href as never))} style={[styles.action, width < 640 && styles.actionCompact]}>
          <Text style={[minionType('ui', fonts), { color: theme.muted }]}>{copyText("전체보기")}</Text>
          <ChevronRight color={theme.muted} size={16} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, marginBottom: minionSpace('section-content') },
  title: { flexShrink: 1, minWidth: 0 },
  action: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  // Preserve a 44-point touch target inside the compact 27-point heading row.
  actionCompact: { marginVertical: -8.5 },
});
