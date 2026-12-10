import type { TextStyle } from 'react-native';

import tokens from '../../packages/design/tokens.json';

type FontStyles = Record<'display' | 'regular' | 'medium' | 'bold' | 'black', TextStyle | undefined>;

export function minionType(
  role: keyof typeof tokens.typography,
  fonts: FontStyles,
  width: number | 'compact' = Infinity,
) {
  const style = tokens.typography[role];
  const dimensions = 'compact' in style && (width === 'compact' || width < style.compact.below) ? style.compact : style;
  const variant = style.font === 'display' ? 'display'
    : style.weight === 900 ? 'black'
    : style.weight === 700 ? 'bold'
    : style.weight === 500 ? 'medium'
    : 'regular';
  return { ...fonts[variant], fontSize: dimensions.size, lineHeight: dimensions.lineHeight };
}

export function minionSpace(role: keyof typeof tokens.spacing, width: number | 'compact' = Infinity) {
  const space = tokens.spacing[role];
  return 'compact' in space && (width === 'compact' || width < space.compact.below) ? space.compact.value : space.value;
}
