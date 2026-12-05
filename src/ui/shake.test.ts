// `withTiming` e `withSequence` diventano descrizioni semplici: si controlla cosa si chiede a Reanimated
jest.mock('react-native-reanimated', () => ({
  Easing: { inOut: (f: unknown) => ({ inOut: f }), ease: 'ease' },
  withTiming: (to: number, config: object) => ({ to, ...config }),
  withSequence: (...steps: unknown[]) => ({ sequence: steps }),
}));

import { SHAKE_DISTANCE, SHAKE_PUZZLE_MS, SHAKE_TILE_MS, shakeAnimation, shakeSteps } from './shake';

describe('shakeSteps', () => {
  test('nei rompicapi (0,4 s): −5 px in 100 ms, +5 px in 200 ms, di nuovo 0 in 100 ms', () => {
    expect(SHAKE_PUZZLE_MS).toBe(400);
    expect(shakeSteps(SHAKE_PUZZLE_MS)).toEqual([{ to: -5, ms: 100 }, { to: 5, ms: 200 }, { to: 0, ms: 100 }]);
  });

  test('sulla tessera (0,42 s) restano i 105 + 210 + 105 ms di prima', () => {
    expect(SHAKE_TILE_MS).toBe(420);
    expect(shakeSteps(SHAKE_TILE_MS)).toEqual([{ to: -5, ms: 105 }, { to: 5, ms: 210 }, { to: 0, ms: 105 }]);
  });

  test('lo spostamento è di 5 px', () => {
    expect(SHAKE_DISTANCE).toBe(5);
  });
});

describe('shakeAnimation', () => {
  test('sono tre spostamenti di fila, con ease-in-out', () => {
    const easing = { inOut: 'ease' };
    expect(shakeAnimation(SHAKE_PUZZLE_MS)).toEqual({
      sequence: [
        { to: -5, duration: 100, easing },
        { to: 5, duration: 200, easing },
        { to: 0, duration: 100, easing },
      ],
    });
  });

  test('la durata cambia i tempi e non lo spostamento', () => {
    expect(shakeAnimation(SHAKE_TILE_MS)).toMatchObject({ sequence: [{ to: -5, duration: 105 }, { to: 5, duration: 210 }, { to: 0, duration: 105 }] });
  });
});
