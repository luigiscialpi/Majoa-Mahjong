import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { Text, type AppTextProps } from './AppText';

/** dp al secondo: il passo di Android e di `basicMarquee` in Compose. */
export const MARQUEE_SPEED = 30;
export const MARQUEE_PAUSE_MS = 1500;
export const MARQUEE_RETURN_MS = 1000;
/** Poi si ferma: un testo che non smette di muoversi distrae (WCAG 2.2.2). Riparte se cambia o se si torna sullo schermo. */
export const MARQUEE_PASSES = 3;

export type MarqueeProps = Omit<AppTextProps, 'numberOfLines' | 'children'> & {
  children: string;
  /** Misura e posizione del riquadro: il testo scorre dentro. */
  containerStyle?: StyleProp<ViewStyle>;
  /** Dove sta il testo quando ci sta tutto. */
  align?: 'left' | 'center';
  /** `false` su uno schermo coperto o in un'altra scheda: tornando, i passaggi ricominciano. */
  active?: boolean;
  /** Righe del testo fermo, con «riduci animazioni» di sistema. */
  staticLines?: number;
};

/**
 * Testo su una riga che, solo se non ci sta, scorre fino in fondo e torna. Per nomi e titoli in spazi di misura fissa: mai
 * per frasi da leggere, pulsanti o contatori. I tocchi passano al genitore.
 */
export function Marquee({ children, containerStyle, align = 'left', active = true, staticLines = 2, style, ...textProps }: MarqueeProps) {
  const reduced = useReducedMotion();
  const [box, setBox] = useState(0);
  const [content, setContent] = useState(0);
  const overflow = box > 0 ? Math.round(content - box) : 0;
  const offset = useSharedValue(0);

  useEffect(() => {
    offset.value = 0;
    if (!active || overflow <= 1) return;
    offset.value = withRepeat(
      withSequence(
        withDelay(MARQUEE_PAUSE_MS, withTiming(-overflow, { duration: (overflow / MARQUEE_SPEED) * 1000, easing: Easing.linear })),
        withDelay(MARQUEE_PAUSE_MS, withTiming(0, { duration: MARQUEE_RETURN_MS })),
      ),
      MARQUEE_PASSES,
    );
    return () => cancelAnimation(offset);
    // `children`: un testo nuovo largo quanto il vecchio deve ripartire dall'inizio
  }, [active, overflow, children, offset]);

  const moving = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }));
  const centered = align === 'center';

  if (reduced) {
    return (
      <View style={containerStyle}>
        <Text {...textProps} style={[style, centered ? styles.centeredText : null]} numberOfLines={staticLines}>
          {children}
        </Text>
      </View>
    );
  }
  return (
    <View style={containerStyle} pointerEvents="none" onLayout={(e) => setBox(e.nativeEvent.layout.width)}>
      <ScrollView
        horizontal
        scrollEnabled={false}
        showsHorizontalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={[styles.content, centered ? styles.centeredContent : null]}
        onContentSizeChange={(width) => setContent(width)}
      >
        <Animated.View style={moving}>
          <Text {...textProps} style={style} numberOfLines={1}>
            {children}
          </Text>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  // Senza, lo `ScrollView` orizzontale si allunga anche in altezza
  scroll: { flexGrow: 0 },
  content: { flexGrow: 1 },
  centeredContent: { justifyContent: 'center' },
  centeredText: { textAlign: 'center' },
});
