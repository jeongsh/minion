import Check from 'lucide-react-native/icons/check';
import Globe from 'lucide-react-native/icons/globe';
import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useLocale } from 'use-intl';

import { BottomSheet } from '@/components/bottom-sheet';
import { minionType } from '@/constants/minion-design';
import { useMinionTheme } from '@/hooks/use-minion-theme';
import { useChangeLanguage, useCopy } from '@/lib/i18n';

const languages = [['ko', '한국어'], ['en', 'English'], ['zh', '简体中文']] as const;

export function LanguagePicker({ color }: { color: string }) {
  const { fonts, theme } = useMinionTheme();
  const [open, setOpen] = useState(false);
  const locale = useLocale();
  const select = useChangeLanguage();
  const copy = useCopy();
  const title = copy('언어');

  return <>
    <Pressable accessibilityLabel={title} accessibilityRole="button" accessibilityState={{ expanded: open }}
      onPress={() => setOpen(true)} style={styles.trigger}>
      <Globe color={color} size={20} />
    </Pressable>
    {open && <BottomSheet open onClose={() => setOpen(false)} title={title}>
      {languages.map(([value, name]) => (
        <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: locale === value }}
          accessibilityLanguage={value === 'zh' ? 'zh-Hans' : value}
          onPress={() => { select(value); setOpen(false); }} style={styles.option}>
          <Text style={[minionType('ui', fonts), { color: theme.ink }]}>{name}</Text>
          {locale === value && <Check color={theme.ink} size={16} />}
        </Pressable>
      ))}
    </BottomSheet>}
  </>;
}

const styles = StyleSheet.create({
  trigger: { alignItems: 'center', height: 44, justifyContent: 'center', width: 44 },
  option: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', minHeight: 44 },
});
