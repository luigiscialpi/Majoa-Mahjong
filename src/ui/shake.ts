import { Easing, withSequence, withTiming } from 'react-native-reanimated';

/** Di quanto si sposta la scossa, in px (`@keyframes shake`, riga 225 dell'originale). */
export const SHAKE_DISTANCE = 5;
/** Durata nei rompicapi (`.opt.bad`: `shake .4s`). */
export const SHAKE_PUZZLE_MS = 400;
/** Durata sulla tessera rifiutata (`.tile.target`: `shake .42s ease-in-out`). */
export const SHAKE_TILE_MS = 420;

export type ShakeStep = { readonly to: number; readonly ms: number };

/** I tre tratti della scossa: a un quarto −5 px, ai tre quarti +5 px e alla fine di nuovo 0. */
export function shakeSteps(durationMs: number): readonly [ShakeStep, ShakeStep, ShakeStep] {
  return [
    { to: -SHAKE_DISTANCE, ms: durationMs / 4 },
    { to: SHAKE_DISTANCE, ms: durationMs / 2 },
    { to: 0, ms: durationMs / 4 },
  ];
}

/** L'animazione di uno spostamento orizzontale (`translateX`) da assegnare a un valore condiviso di Reanimated. */
export function shakeAnimation(durationMs: number) {
  const easing = Easing.inOut(Easing.ease);
  const [first, second, third] = shakeSteps(durationMs);
  return withSequence(
    withTiming(first.to, { duration: first.ms, easing }),
    withTiming(second.to, { duration: second.ms, easing }),
    withTiming(third.to, { duration: third.ms, easing }),
  );
}
