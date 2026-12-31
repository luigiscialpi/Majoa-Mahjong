/**
 * Reanimated nei test: i moduli nativi non si caricano. Vale per le suite senza un `jest.mock` proprio; le animazioni
 * arrivano subito al valore finale.
 */
import { useRef } from 'react';
import { Text, View } from 'react-native';

export default { View, Text, createAnimatedComponent: <T>(component: T) => component };
export const Easing = { linear: 0, ease: 0, out: (f: unknown) => f, in: (f: unknown) => f, inOut: (f: unknown) => f, bezier: () => 0 };
export const useSharedValue = <T>(value: T) => useRef({ value }).current;
export const useDerivedValue = <T>(fn: () => T) => ({ value: fn() });
export const useAnimatedStyle = <T>(fn: () => T) => fn();
export const useReducedMotion = () => false;
export const cancelAnimation = () => {};
export const withTiming = <T>(value: T) => value;
export const withDelay = <T>(_ms: number, value: T) => value;
export const withSequence = <T>(...values: T[]) => values[values.length - 1];
export const withRepeat = <T>(value: T) => value;
export const runOnJS = <T>(fn: T) => fn;
