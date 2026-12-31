import { StyleSheet, Text as NativeText, type TextProps, type TextStyle } from 'react-native';
import { useBigUi } from './SettingsProvider';

/** «Testi più grandi»: i testi piccoli guadagnano 3 punti, i titoli 2; simboli e decorazioni da 32 in su restano. */
export function bigFontSize(size: number): number {
  if (size <= 19) return size + 3;
  return size < 32 ? size + 2 : size;
}

function enlarge(style: TextStyle | undefined): TextStyle | null {
  // Senza `fontSize` il testo annidato eredita quello, già ingrandito, del padre
  if (style?.fontSize === undefined) return null;
  const fontSize = bigFontSize(style.fontSize);
  return style.lineHeight === undefined ? { fontSize } : { fontSize, lineHeight: Math.round((style.lineHeight * fontSize) / style.fontSize) };
}

export type AppTextProps = TextProps & {
  /** Testo chiuso in una casella o in un disegno di misura fissa: non cresce. */
  fixed?: boolean;
};

/** Il `Text` dell'app: l'unico punto in cui «Testi e pulsanti più grandi» tocca i testi. */
export function Text({ style, fixed = false, ...props }: AppTextProps) {
  const big = useBigUi() && !fixed;
  return <NativeText {...props} style={big ? [style, enlarge(StyleSheet.flatten(style))] : style} />;
}
