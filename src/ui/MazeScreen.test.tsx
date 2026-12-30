import { StyleSheet } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { serializeProgress } from '../application/progressCodec';
import { createMemorySaveStore, type SaveStore } from '../application/saveStore';
import { MAZE_HINT_MS, MAZE_WIN_DELAY_MS, canStep, createMaze, mazeGoal, shortestPath } from '../domain/mazePuzzle';
import { newProgress, type Progress } from '../domain/progress';
import type { PuzzleDifficulty } from '../domain/puzzles';
import { createFakeSoundService } from '../infrastructure/audio/fakeSoundService';
import { setSoundService } from '../infrastructure/audio/soundService';
import { ANIMAL_DESIGNS } from '../infrastructure/content/puzzleAnimals';
import { LanguageProvider } from '../infrastructure/i18n';
import { Cardboard } from './Cardboard';
import { ARROW, MAZE_COLORS, PANEL_RADIUS, PANEL_SHADOW, WALL_COLOR, mazeCellSize, mazePanelSize, playerSize } from './mazeGeometry';
import { MazeScreen } from './MazeScreen';
import { MiniTile } from './miniTiles';

// Skia e il disegno dei cartoni non girano nei test: si controlla cosa ricevono
jest.mock('./miniTiles', () => {
  const React = require('react'); // eslint-disable-line @typescript-eslint/no-require-imports
  const { View } = require('react-native'); // eslint-disable-line @typescript-eslint/no-require-imports
  return { MiniTile: jest.fn(() => React.createElement(View, { testID: 'player' })) };
});
const miniMock = MiniTile as unknown as jest.Mock<unknown, [{ slot: number; width: number; height: number; flat?: boolean }]>;
jest.mock('./Cardboard', () => {
  const React = require('react'); // eslint-disable-line @typescript-eslint/no-require-imports
  const { View } = require('react-native'); // eslint-disable-line @typescript-eslint/no-require-imports
  return { Cardboard: jest.fn(({ children }: { children?: unknown }) => React.createElement(View, null, children)) };
});
type CardboardArgs = { width: number; height: number; radius: number; shadow?: number; from?: string; to?: string; shadowColor?: string };
const cardboardMock = Cardboard as unknown as jest.Mock<unknown, [CardboardArgs]>;
jest.mock('react-native-gesture-handler', () => {
  const handlers: Record<string, unknown> = {};
  const builder: Record<string, unknown> = {};
  for (const name of ['runOnJS', 'maxPointers', 'minDistance']) builder[name] = () => builder;
  for (const name of ['onEnd']) builder[name] = (handler: unknown) => ((handlers[name] = handler), builder);
  return { Gesture: { Pan: () => builder }, GestureDetector: ({ children }: { children: unknown }) => children, __handlers: handlers };
});
const gesture = (jest.requireMock('react-native-gesture-handler') as { __handlers: { onEnd: (e: { translationX: number; translationY: number }) => void } }).__handlers;
jest.mock('./svgs', () => ({ useTileSvgs: () => [] }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

jest.setTimeout(30_000);

const SEED = 3;
const startOf = (difficulty: PuzzleDifficulty) => createMaze(difficulty, ANIMAL_DESIGNS, SEED);
const easy = startOf('easy');
const route = shortestPath(easy.walls, easy.size, 0);
const cell = (k: number) => `maze-cell-${k}`;
const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const wait = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });
const info = () => screen.getByTestId('maze-moves').props.children;
const styleOf = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style) as Record<string, unknown>;
const hintRings = () => screen.queryAllByTestId(/^maze-hint-\d+$/).map((n) => Number(n.props.testID.split('-')[2]));
const saved = async (store: SaveStore): Promise<Progress> => {
  const loaded = await store.loadProgress();
  if (!loaded.ok) throw new Error('progressi illeggibili');
  return loaded.value;
};

let sound = createFakeSoundService();
beforeEach(() => {
  jest.useFakeTimers();
  sound = createFakeSoundService();
  setSoundService(sound.service);
  miniMock.mockClear();
  cardboardMock.mockClear();
});
afterEach(() => {
  setSoundService(null);
  jest.useRealTimers();
});

async function setup(coins = 3, difficulty: PuzzleDifficulty = 'easy') {
  const progress: Progress = { ...newProgress(), coins };
  const store = createMemorySaveStore({ progress: serializeProgress(progress) });
  const onProgress = jest.fn();
  const onExit = jest.fn();
  await render(
    <LanguageProvider initial="it">
      <MazeScreen difficulty={difficulty} store={store} progress={progress} onProgress={onProgress} onExit={onExit} seed={SEED} />
    </LanguageProvider>,
  );
  await screen.findByTestId(cell(0));
  return { store, onProgress, onExit };
}

/** Fa il percorso giusto da `from` in poi, una casella alla volta. */
async function walk(cells: readonly number[]) {
  for (const k of cells) await press(cell(k));
}
const lastMini = () => miniMock.mock.calls.slice(-1)[0][0];

describe('avvio', () => {
  test('toglie 1 ✨ e scrive subito, parte da «Mosse: 0» con tre aiuti', async () => {
    const { store, onProgress } = await setup(3);
    expect(screen.getByTestId('maze-coins').props.children).toBe('✨ 2');
    expect((await saved(store)).coins).toBe(2);
    expect(onProgress).toHaveBeenCalledWith(expect.objectContaining({ coins: 2 }));
    expect(info()).toBe('Mosse: 0');
    expect(screen.getByTestId('maze-hint').props.accessibilityLabel).toBe('Aiuto (3)');
  });

  test('senza ✨ compare l\'avviso e niente labirinto', async () => {
    const progress: Progress = { ...newProgress(), coins: 0 };
    const store = createMemorySaveStore({ progress: serializeProgress(progress) });
    await render(
      <LanguageProvider initial="it">
        <MazeScreen difficulty="easy" store={store} progress={progress} onProgress={jest.fn()} onExit={jest.fn()} seed={SEED} />
      </LanguageProvider>,
    );
    expect(await screen.findByTestId('maze-notice')).toBeTruthy();
    expect(screen.queryByTestId(cell(0))).toBeNull();
  });

  test.each([['easy', 49], ['medium', 81], ['hard', 121]] as const)('%s: %i caselle', async (difficulty, count) => {
    await setup(3, difficulty);
    expect(screen.getAllByTestId(/^maze-cell-\d+$/)).toHaveLength(count);
  });
});

describe('aspetto', () => {
  const size = mazeCellSize(7, 750, 1334);

  test('la casella dell\'animale, quella della stella e le altre hanno i colori dell\'originale', async () => {
    await setup(3);
    expect(styleOf(cell(0))).toMatchObject({ backgroundColor: MAZE_COLORS.here, width: size, height: size });
    expect(styleOf(cell(mazeGoal(7)))).toMatchObject({ backgroundColor: MAZE_COLORS.goal });
    expect(styleOf(cell(8))).toMatchObject({ backgroundColor: MAZE_COLORS.cell });
    expect(screen.getByText('⭐')).toBeTruthy();
  });

  test('i muri sono barre piene di 3 `#6b4a2a` solo sui lati chiusi (evita tagli diagonali dei bordi RN)', async () => {
    await setup(3);
    for (let k = 0; k < 49; k++) {
      const w = easy.walls[k];
      for (const side of ['top', 'right', 'bottom', 'left'] as const) {
        const wall = screen.queryByTestId(`maze-wall-${k}-${side}`);
        if (w[side]) {
          expect(wall).toBeTruthy();
          expect(StyleSheet.flatten(wall!.props.style)).toMatchObject({ backgroundColor: WALL_COLOR });
        } else {
          expect(wall).toBeNull();
        }
      }
    }
  });

  test('l\'animale è la miniatura piatta del suo disegno, grande l\'84% della casella senza i muri', async () => {
    await setup(3);
    expect(lastMini()).toMatchObject({ slot: easy.design, flat: true, width: playerSize(size), height: playerSize(size) });
  });

  test('il pannello è un cartone a tinta unita `#fff7dd`, raggio 10, ombra 5, con le caselle e il margine', async () => {
    await setup(3);
    expect(cardboardMock.mock.calls[0][0]).toMatchObject({ width: mazePanelSize(7, size), height: mazePanelSize(7, size), radius: PANEL_RADIUS, shadow: PANEL_SHADOW, from: '#fff7dd', to: '#fff7dd' });
  });

  test('le frecce sono state rimosse: si muove con swipe o tocco sulle caselle', async () => {
    await setup(3);
    expect(screen.queryByTestId('maze-arrow-up')).toBeNull();
    expect(screen.getByTestId('maze-swipe-area')).toBeTruthy();
  });
});

describe('mosse', () => {
  test('toccare la casella accanto senza muro sposta l\'animale e conta una mossa', async () => {
    await setup(3);
    await press(cell(route[1]));
    expect(info()).toBe('Mosse: 1');
    expect(styleOf(cell(route[1]))).toMatchObject({ backgroundColor: MAZE_COLORS.here });
    expect(styleOf(cell(0))).toMatchObject({ backgroundColor: MAZE_COLORS.cell });
  });

  test('un muro, una casella lontana o la propria non fanno niente, e suonano «blocked»', async () => {
    await setup(3);
    const wallNeighbor = [1, 7].find((to) => !canStep(easy.walls, 7, 0, to))!;
    for (const to of [wallNeighbor, 12, 0]) await press(cell(to));
    expect(info()).toBe('Mosse: 0');
    expect(sound.played).toEqual(['start', 'blocked', 'blocked', 'blocked']);
    expect(sound.haptics).toEqual(['warning', 'warning', 'warning']);
  });

  test('una mossa fa «select» con la vibrazione leggera', async () => {
    await setup(3);
    await press(cell(route[1]));
    expect(sound.played).toEqual(['start', 'select']);
    expect(sound.haptics).toEqual(['light']);
  });

  test('lo swipe porta nella casella accanto, se non c\'è un muro', async () => {
    await setup(3);
    const translation = route[1] === 1 ? { translationX: 40, translationY: 5 } : { translationX: 5, translationY: 40 };
    await act(async () => { gesture.onEnd(translation); });
    expect(info()).toBe('Mosse: 1');
    expect(styleOf(cell(route[1]))).toMatchObject({ backgroundColor: MAZE_COLORS.here });
  });

  test('swipe su e a sinistra dalla prima casella sono fuori dal labirinto: «blocked», niente mossa', async () => {
    await setup(3);
    await act(async () => { gesture.onEnd({ translationX: 0, translationY: -40 }); });
    await act(async () => { gesture.onEnd({ translationX: -40, translationY: 0 }); });
    expect(info()).toBe('Mosse: 0');
    expect(sound.played).toEqual(['start', 'blocked', 'blocked']);
  });

  test('tornare indietro conta come una mossa', async () => {
    await setup(3);
    await press(cell(route[1]));
    await press(cell(0));
    expect(info()).toBe('Mosse: 2');
  });
});

describe('vittoria', () => {
  async function finish() {
    await wait(MAZE_WIN_DELAY_MS);
    await act(async () => {});
  }

  test('con il percorso giusto: 3 stelle, 350 ms dopo l\'ultima casella, +2 ✨ la prima volta, scritti subito', async () => {
    const { store, onExit } = await setup(3);
    await walk(route.slice(1));
    expect(screen.queryByTestId('maze-win')).toBeNull();
    await wait(MAZE_WIN_DELAY_MS - 1);
    expect(screen.queryByTestId('maze-win')).toBeNull();
    await wait(1);
    await act(async () => {});
    expect(screen.getByTestId('gift-body').props.children).toBe('★★★\nPrima vittoria: +2 monete');
    const after = await saved(store);
    expect(after.coins).toBe(4);
    expect(after.puzzles).toEqual({ 'maze:easy': 3 });
    await press('gift-ok');
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  test('con qualche giro in più: 2 stelle; con troppi: 1', async () => {
    const shortest = easy.shortest;
    const pairs = (extra: number) => Array.from({ length: extra }, () => [route[1], 0]).flat();
    // mosse = shortest + 2·extra
    const twoStars = Math.floor(shortest * 1.3 - shortest) / 2 + 1;
    const extraTwo = Math.ceil(twoStars);
    expect(shortest + 2 * extraTwo).toBeGreaterThan(shortest * 1.3);
    expect(shortest + 2 * extraTwo).toBeLessThanOrEqual(shortest * 2);
    await setup(3);
    await walk(pairs(extraTwo));
    await walk(route.slice(1));
    await finish();
    expect(screen.getByTestId('gift-body').props.children).toContain('★★☆');
  });

  test('con troppe mosse: 1 stella', async () => {
    await setup(3);
    const extra = Math.ceil((easy.shortest + 1) / 2);
    await walk(Array.from({ length: extra }, () => [route[1], 0]).flat());
    await walk(route.slice(1));
    await finish();
    expect(screen.getByTestId('gift-body').props.children).toContain('★☆☆');
  });

  test('alla stella non si muove più nulla e non suona', async () => {
    await setup(3);
    await walk(route.slice(1));
    const before = [...sound.played];
    await press(cell(route[route.length - 2]));
    expect(sound.played).toEqual(before);
    expect(info()).toBe(`Mosse: ${easy.shortest}`);
  });
});

describe('aiuto', () => {
  test('accende per 3 s le 4 caselle del percorso giusto, con il messaggio, e consuma un aiuto', async () => {
    await setup(3);
    await press('maze-hint');
    expect(hintRings()).toEqual([...route.slice(1, 5)].sort((a, b) => a - b));
    expect(screen.getByTestId('maze-note').props.children).toBe('Segui le caselle luminose · con aiuto: massimo 2 ★');
    expect(screen.getByTestId('maze-hint').props.accessibilityLabel).toBe('Aiuto (2)');
    expect(info()).toBe('Mosse: 0');
    await wait(MAZE_HINT_MS - 1);
    expect(hintRings()).toHaveLength(4);
    await wait(1);
    expect(hintRings()).toHaveLength(0);
  });

  test('una mossa spegne le caselle luminose', async () => {
    await setup(3);
    await press('maze-hint');
    await press(cell(route[1]));
    expect(hintRings()).toHaveLength(0);
  });

  test('finiti i tre aiuti: messaggio e «blocked»', async () => {
    await setup(3);
    for (let n = 0; n < 3; n++) await press('maze-hint');
    expect(sound.played).toEqual(['start', 'select', 'select', 'select']);
    await press('maze-hint');
    expect(sound.played.slice(-1)).toEqual(['blocked']);
    expect(screen.getByTestId('maze-note').props.children).toContain('Non ci sono più aiuti');
  });

  test('con un aiuto la vittoria dà al massimo 2 stelle', async () => {
    await setup(3);
    await press('maze-hint');
    await walk(route.slice(1));
    await wait(MAZE_WIN_DELAY_MS);
    await act(async () => {});
    expect(screen.getByTestId('gift-body').props.children).toContain('★★☆');
  });
});

describe('uscita', () => {
  test('senza mosse (anche dopo un aiuto) la ✨ torna indietro', async () => {
    const { store, onExit } = await setup(3);
    await press('maze-hint');
    await press('maze-back');
    await act(async () => {});
    expect((await saved(store)).coins).toBe(3);
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  test('dopo una mossa, anche sbagliata, resta pagata', async () => {
    const { store } = await setup(3);
    await press(cell(route[1]));
    await press('maze-back');
    await press('maze-leave-confirm');
    await act(async () => {});
    expect((await saved(store)).coins).toBe(2);
  });
});
