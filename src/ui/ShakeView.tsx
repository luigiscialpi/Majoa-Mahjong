import { useEffect, useRef, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { SHAKE_PUZZLE_MS, shakeAnimation } from './shake';
import { useReduceMotion } from './useReduceMotion';

export type ShakeViewProps = {
  /** Ogni volta che cambia, il contenuto scuote una volta (non alla prima visualizzazione). */
  shakeKey: number;
  durationMs?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/** Una vista che scuote in orizzontale quando `shakeKey` cambia (come `shake` dell'originale); ferma se il sistema chiede di ridurre il movimento. */
export function ShakeView({ shakeKey, durationMs = SHAKE_PUZZLE_MS, style, children }: ShakeViewProps) {
  const x = useSharedValue(0);
  const previous = useRef(shakeKey);
  const reduceMotion = useReduceMotion();
  const animated = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  useEffect(() => {
    if (shakeKey === previous.current) return;
    previous.current = shakeKey;
    if (reduceMotion) return;
    x.value = 0;
    x.value = shakeAnimation(durationMs);
  }, [shakeKey, durationMs, reduceMotion, x]);

  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}
