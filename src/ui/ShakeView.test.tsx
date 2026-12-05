import { Text } from 'react-native';
import { render, screen } from '@testing-library/react-native';

// Il valore condiviso è un oggetto semplice che il test può leggere; `withSequence` e `withTiming` restano descrizioni
const mockShared: { current: { value: unknown } | null } = { current: null };
jest.mock('react-native-reanimated', () => {
  const React = require('react'); // eslint-disable-line @typescript-eslint/no-require-imports
  const { View } = require('react-native'); // eslint-disable-line @typescript-eslint/no-require-imports
  return {
    __esModule: true,
    default: { View },
    useSharedValue: (initial: unknown) => {
      const shared = React.useRef({ value: initial }).current;
      mockShared.current = shared;
      return shared;
    },
    useAnimatedStyle: (fn: () => unknown) => fn(),
    Easing: { inOut: (f: unknown) => ({ inOut: f }), ease: 'ease' },
    withTiming: (to: number, config: object) => ({ to, ...config }),
    withSequence: (...steps: unknown[]) => ({ sequence: steps }),
  };
});
const mockReduce = { current: false };
jest.mock('./useReduceMotion', () => ({ useReduceMotion: () => mockReduce.current }));

import { SHAKE_PUZZLE_MS, SHAKE_TILE_MS, shakeAnimation } from './shake';
import { ShakeView } from './ShakeView';

const shared = () => mockShared.current!;

beforeEach(() => {
  mockReduce.current = false;
});

describe('ShakeView', () => {
  test('mostra il contenuto e non scuote alla prima visualizzazione, nemmeno con una chiave diversa da 0', async () => {
    await render(<ShakeView shakeKey={5}><Text>dentro</Text></ShakeView>);
    expect(screen.getByText('dentro')).toBeTruthy();
    expect(shared().value).toBe(0);
  });

  test('con la stessa chiave non scuote', async () => {
    const { rerender } = await render(<ShakeView shakeKey={1}><Text>x</Text></ShakeView>);
    await rerender(<ShakeView shakeKey={1}><Text>y</Text></ShakeView>);
    expect(shared().value).toBe(0);
  });

  test('quando la chiave cambia scuote per 400 ms', async () => {
    const { rerender } = await render(<ShakeView shakeKey={0}><Text>x</Text></ShakeView>);
    await rerender(<ShakeView shakeKey={1}><Text>x</Text></ShakeView>);
    expect(shared().value).toEqual(shakeAnimation(SHAKE_PUZZLE_MS));
  });

  test('a ogni cambio di chiave riparte', async () => {
    const { rerender } = await render(<ShakeView shakeKey={0}><Text>x</Text></ShakeView>);
    await rerender(<ShakeView shakeKey={1}><Text>x</Text></ShakeView>);
    shared().value = 'finita';
    await rerender(<ShakeView shakeKey={2}><Text>x</Text></ShakeView>);
    expect(shared().value).toEqual(shakeAnimation(SHAKE_PUZZLE_MS));
  });

  test('un nuovo disegno con la chiave di prima, dopo una scossa, non la rifà', async () => {
    const { rerender } = await render(<ShakeView shakeKey={0}><Text>x</Text></ShakeView>);
    await rerender(<ShakeView shakeKey={1}><Text>x</Text></ShakeView>);
    shared().value = 'finita';
    await rerender(<ShakeView shakeKey={1}><Text>y</Text></ShakeView>);
    expect(shared().value).toBe('finita');
  });

  test('la durata si sceglie con durationMs', async () => {
    const { rerender } = await render(<ShakeView shakeKey={0} durationMs={SHAKE_TILE_MS}><Text>x</Text></ShakeView>);
    await rerender(<ShakeView shakeKey={1} durationMs={SHAKE_TILE_MS}><Text>x</Text></ShakeView>);
    expect(shared().value).toEqual(shakeAnimation(SHAKE_TILE_MS));
  });

  test('con la riduzione del movimento non scuote', async () => {
    mockReduce.current = true;
    const { rerender } = await render(<ShakeView shakeKey={0}><Text>x</Text></ShakeView>);
    await rerender(<ShakeView shakeKey={1}><Text>x</Text></ShakeView>);
    expect(shared().value).toBe(0);
  });

  test('una scossa saltata per la riduzione del movimento non parte dopo, quando la riduzione finisce', async () => {
    mockReduce.current = true;
    const { rerender } = await render(<ShakeView shakeKey={0}><Text>x</Text></ShakeView>);
    await rerender(<ShakeView shakeKey={1}><Text>x</Text></ShakeView>);
    mockReduce.current = false;
    await rerender(<ShakeView shakeKey={1}><Text>x</Text></ShakeView>);
    expect(shared().value).toBe(0);
  });

  test('lo spostamento va nello stile, insieme a quello passato', async () => {
    await render(<ShakeView shakeKey={0} style={{ width: 40 }}><Text>x</Text></ShakeView>);
    const flat = Object.assign({}, ...[screen.getByText('x').parent!.props.style].flat(3).filter(Boolean));
    expect(flat).toMatchObject({ width: 40, transform: [{ translateX: 0 }] });
  });
});
