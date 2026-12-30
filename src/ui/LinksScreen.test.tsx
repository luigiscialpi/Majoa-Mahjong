import { StyleSheet } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { serializeProgress } from '../application/progressCodec';
import { createMemorySaveStore, type SaveStore } from '../application/saveStore';
import { LINKS_CONFIG, LINKS_HINT_MS, LINKS_WIN_DELAY_MS, LINK_COLORS, createLinks, type LinksState } from '../domain/linksPuzzle';
import { newProgress, type Progress } from '../domain/progress';
import { PUZZLE_HINTS, type PuzzleDifficulty } from '../domain/puzzles';
import { createFakeSoundService } from '../infrastructure/audio/fakeSoundService';
import { setSoundService } from '../infrastructure/audio/soundService';
import { ANIMAL_DESIGNS } from '../infrastructure/content/puzzleAnimals';
import { LanguageProvider } from '../infrastructure/i18n';
import { Cardboard } from './Cardboard';
import { CELL, GRID, linksBoardSize, linksCellOrigin, linksCellSize } from './linksGeometry';
import { LinksScreen } from './LinksScreen';
import { MiniTile } from './miniTiles';

// Skia, il disegno del cartone e i gesti nativi non girano nei test: i gesti si guidano a mano con i loro tre momenti
jest.mock('./miniTiles', () => {
  const React = require('react'); // eslint-disable-line @typescript-eslint/no-require-imports
  const { View } = require('react-native'); // eslint-disable-line @typescript-eslint/no-require-imports
  return { MiniTile: jest.fn(({ testID }: { testID?: string }) => React.createElement(View, { testID })) };
});
type MiniArgs = { slot: number; width: number; height: number; flat?: boolean; testID?: string };
const miniMock = MiniTile as unknown as jest.Mock<unknown, [MiniArgs]>;
jest.mock('./Cardboard', () => {
  const React = require('react'); // eslint-disable-line @typescript-eslint/no-require-imports
  const { View } = require('react-native'); // eslint-disable-line @typescript-eslint/no-require-imports
  return { Cardboard: jest.fn(({ children }: { children?: unknown }) => React.createElement(View, null, children)) };
});
const cardboardMock = Cardboard as unknown as jest.Mock<unknown, [Record<string, unknown>]>;
type Handlers = { onBegin: (e: { x: number; y: number }) => void; onUpdate: (e: { x: number; y: number }) => void; onFinalize: () => void };
jest.mock('react-native-gesture-handler', () => {
  const handlers: Record<string, unknown> = {};
  const builder: Record<string, unknown> = {};
  for (const name of ['runOnJS', 'maxPointers', 'minDistance']) builder[name] = () => builder;
  for (const name of ['onBegin', 'onUpdate', 'onFinalize']) builder[name] = (handler: unknown) => ((handlers[name] = handler), builder);
  return { Gesture: { Pan: () => builder }, GestureDetector: ({ children }: { children: unknown }) => children, __handlers: handlers };
});
const gesture = (jest.requireMock('react-native-gesture-handler') as { __handlers: Handlers }).__handlers;
jest.mock('./svgs', () => ({ useTileSvgs: () => [] }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

jest.setTimeout(30_000);

const SEED = 3;
const startOf = (difficulty: PuzzleDifficulty) => createLinks(difficulty, ANIMAL_DESIGNS, SEED);
const easy = startOf('easy');
// La finestra dei test è 750 × 1334
const cellSide = (s: LinksState) => linksCellSize(s.size, 750, 1334);
const center = (s: LinksState, index: number) => {
  const side = cellSide(s);
  const { left, top } = linksCellOrigin(index, s.size, side);
  return { x: left + side / 2, y: top + side / 2 };
};
const down = (index: number, game = easy) => act(async () => gesture.onBegin(center(game, index)));
const move = (index: number, game = easy) => act(async () => gesture.onUpdate(center(game, index)));
const up = () => act(async () => gesture.onFinalize());
/** Un trascinamento intero lungo le caselle date. */
async function drag(cells: readonly number[], game = easy) {
  await down(cells[0], game);
  for (const c of cells.slice(1)) await move(c, game);
  await up();
}
const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const wait = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });
const info = () => screen.getByTestId('links-pairs').props.children;
const note = () => screen.queryByTestId('links-note')?.props.children ?? null;
const styleOf = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style) as Record<string, unknown>;
const fill = (index: number) => styleOf(`links-cell-${index}`).backgroundColor;
const ids = (pattern: RegExp) => screen.queryAllByTestId(pattern).map((n) => Number(n.props.testID.split('-')[2])).sort((a, b) => a - b);
const saved = async (store: SaveStore): Promise<Progress> => {
  const loaded = await store.loadProgress();
  if (!loaded.ok) throw new Error('progressi illeggibili');
  return loaded.value;
};
const tinted = (pair: number) => `${LINK_COLORS[pair]}${CELL.tint}`;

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

async function setup(difficulty: PuzzleDifficulty = 'easy', coins = 3) {
  const progress: Progress = { ...newProgress(), coins };
  const store = createMemorySaveStore({ progress: serializeProgress(progress) });
  const onProgress = jest.fn();
  const onExit = jest.fn();
  await render(
    <LanguageProvider initial="it">
      <LinksScreen difficulty={difficulty} store={store} progress={progress} onProgress={onProgress} onExit={onExit} seed={SEED} />
    </LanguageProvider>,
  );
  await screen.findByTestId('links-board');
  return { store, onProgress, onExit };
}
/** Collega tutte le coppie con i tracciati della soluzione. */
async function solve(game = easy) {
  for (const path of game.paths) await drag(path, game);
}

describe('avvio', () => {
  test('toglie 1 ✨ e scrive subito, parte da «Collegate: 0/3» con tre aiuti e l\'istruzione', async () => {
    const { store } = await setup();
    expect(screen.getByTestId('links-coins').props.children).toBe('✨ 2');
    expect((await saved(store)).coins).toBe(2);
    expect(info()).toBe(`Collegate: 0/${easy.paths.length}`);
    expect(screen.getByTestId('links-hint').props.accessibilityLabel).toBe('Aiuto (3)');
    expect(screen.getByText('Trascina il dito da un animale al suo gemello')).toBeTruthy();
    expect(note()).toBeNull();
  });

  test('senza ✨ compare l\'avviso e nessuna griglia', async () => {
    const progress: Progress = { ...newProgress(), coins: 0 };
    const store = createMemorySaveStore({ progress: serializeProgress(progress) });
    await render(
      <LanguageProvider initial="it">
        <LinksScreen difficulty="easy" store={store} progress={progress} onProgress={jest.fn()} onExit={jest.fn()} seed={SEED} />
      </LanguageProvider>,
    );
    expect(await screen.findByTestId('links-notice')).toBeTruthy();
    expect(screen.queryByTestId('links-board')).toBeNull();
  });

  test.each(['easy', 'medium', 'hard'] as const)('%s: la griglia ha il lato giusto e due animali per coppia', async (difficulty) => {
    const game = startOf(difficulty);
    await setup(difficulty);
    const n = LINKS_CONFIG[difficulty].size;
    expect(screen.getAllByTestId(/^links-cell-\d+$/)).toHaveLength(n * n);
    const ends = game.paths.flatMap((p) => [p[0], p[p.length - 1]]).sort((a, b) => a - b);
    expect(ids(/^links-animal-\d+$/)).toEqual(ends);
    expect(ids(/^links-ring-\d+$/)).toEqual(ends);
  });
});

describe('aspetto', () => {
  test('il pannello è un cartone crema con le misure dell\'originale', async () => {
    await setup();
    const side = cellSide(easy);
    const size = linksBoardSize(easy.size, side);
    expect(cardboardMock.mock.calls.at(-1)![0]).toMatchObject({ width: size, height: size, radius: GRID.radius, shadow: GRID.shadow, from: GRID.color, to: GRID.color });
    expect(styleOf('links-cell-5')).toMatchObject({ width: side, height: side, borderRadius: CELL.radius, ...linksCellOrigin(5, easy.size, side), backgroundColor: CELL.color });
  });

  test('gli animali di una coppia sono uguali, al 92% della casella, con l\'anello del suo colore', async () => {
    await setup();
    const side = cellSide(easy);
    easy.paths.forEach((path, pair) => {
      for (const c of [path[0], path[path.length - 1]]) {
        const call = [...miniMock.mock.calls].reverse().find((x) => x[0].testID === `links-animal-${c}`)![0];
        expect(call).toMatchObject({ slot: easy.designs[pair], width: side * CELL.art, height: side * CELL.art, flat: true });
        expect(styleOf(`links-ring-${c}`)).toMatchObject({ borderColor: LINK_COLORS[pair], borderWidth: CELL.ring });
      }
    });
  });
});

describe('trascinare', () => {
  test('lungo il tracciato le caselle prendono il colore e il pallino; arrivando al gemello la coppia è collegata con «match_1»', async () => {
    await setup();
    const path = easy.paths[0];
    await drag(path);
    expect(info()).toBe(`Collegate: 1/${easy.paths.length}`);
    for (const c of path) expect(fill(c)).toBe(tinted(0));
    expect(ids(/^links-dot-\d+$/)).toEqual(path.slice(1, -1).sort((a, b) => a - b));
    expect(styleOf(`links-dot-${path[1]}`).color).toBe(LINK_COLORS[0]);
    expect(sound.played).toEqual(['start', 'match_1']);
    expect(sound.haptics).toEqual(['light']);
  });

  test('un dito più veloce del ridisegno non perde caselle: tutti i movimenti nello stesso giro contano', async () => {
    await setup();
    const path = easy.paths[0];
    await act(async () => {
      gesture.onBegin(center(easy, path[0]));
      for (const c of path.slice(1)) gesture.onUpdate(center(easy, c));
      gesture.onFinalize();
    });
    expect(info()).toBe(`Collegate: 1/${easy.paths.length}`);
    for (const c of path) expect(fill(c)).toBe(tinted(0));
  });

  test('lasciando prima del gemello il tracciato sparisce con «blocked»', async () => {
    await setup();
    const path = easy.paths[0];
    await drag(path.slice(0, -1));
    expect(info()).toBe(`Collegate: 0/${easy.paths.length}`);
    for (const c of path) expect(fill(c)).toBe(CELL.color);
    expect(sound.played).toEqual(['start', 'blocked']);
    expect(sound.haptics).toEqual(['warning']);
  });

  test('il disegno segue il dito mentre è giù, e tornando indietro si accorcia', async () => {
    await setup();
    const path = easy.paths[0];
    await down(path[0]);
    await move(path[1]);
    expect(fill(path[1])).toBe(tinted(0));
    await move(path[0]);
    expect(fill(path[1])).toBe(CELL.color);
    await up();
  });

  test('il margine, un intervallo e una casella senza animale non cominciano niente e non suonano', async () => {
    await setup();
    await act(async () => gesture.onBegin({ x: 1, y: 1 }));
    await up();
    const free = [...Array(16).keys()].find((c) => !easy.paths.some((p) => p[0] === c || p[p.length - 1] === c))!;
    await drag([free]);
    expect(sound.played).toEqual(['start']);
  });

  test('un dito che passa dal margine non interrompe il tracciato', async () => {
    await setup();
    const path = easy.paths[0];
    await down(path[0]);
    await act(async () => gesture.onUpdate({ x: -10, y: -10 }));
    for (const c of path.slice(1)) await move(c);
    await up();
    expect(info()).toBe(`Collegate: 1/${easy.paths.length}`);
  });

  test('toccare un animale senza trascinare cancella il suo tracciato e suona «blocked»', async () => {
    await setup();
    await drag(easy.paths[0]);
    await drag([easy.paths[0][0]]);
    expect(info()).toBe(`Collegate: 0/${easy.paths.length}`);
    expect(sound.played).toEqual(['start', 'match_1', 'blocked']);
  });
});

describe('aiuto', () => {
  test('collega la prima coppia, con il messaggio per 3,2 s, e consuma un aiuto', async () => {
    await setup();
    await press('links-hint');
    expect(info()).toBe(`Collegate: 1/${easy.paths.length}`);
    for (const c of easy.paths[0]) expect(fill(c)).toBe(tinted(0));
    expect(note()).toBe('È stata collegata una coppia · con aiuto: massimo 2 ★');
    expect(screen.getByTestId('links-hint').props.accessibilityLabel).toBe('Aiuto (2)');
    expect(sound.played).toEqual(['start', 'select']);
    await wait(LINKS_HINT_MS - 1);
    expect(note()).not.toBeNull();
    await wait(1);
    expect(note()).toBeNull();
  });

  test('finiti i tre aiuti: «blocked» e «Non ci sono più aiuti»', async () => {
    const hard = startOf('hard');
    await setup('hard');
    for (let i = 0; i < PUZZLE_HINTS; i++) await press('links-hint');
    expect(info()).toBe(`Collegate: ${PUZZLE_HINTS}/${hard.paths.length}`);
    await press('links-hint');
    expect(sound.played.slice(-1)).toEqual(['blocked']);
    expect(note()).toContain('Non ci sono più aiuti');
  });

  test('con un aiuto la vittoria dà al massimo 2 stelle', async () => {
    await setup();
    await press('links-hint');
    for (const path of easy.paths.slice(1)) await drag(path);
    await wait(LINKS_WIN_DELAY_MS);
    await act(async () => {});
    expect(screen.getByTestId('gift-body').props.children).toContain('★★☆');
  });
});

describe('vittoria', () => {
  async function finish() {
    await wait(LINKS_WIN_DELAY_MS);
    await act(async () => {});
  }

  test('senza errori: 3 stelle 400 ms dopo l\'ultima coppia, +2 ✨ la prima volta, scritti subito', async () => {
    const { store, onExit } = await setup();
    await solve();
    await wait(LINKS_WIN_DELAY_MS - 1);
    expect(screen.queryByTestId('gift-body')).toBeNull();
    await wait(1);
    await act(async () => {});
    expect(screen.getByTestId('gift-body').props.children).toBe('★★★\nPrima vittoria: +2 monete');
    const after = await saved(store);
    expect([after.coins, after.puzzles]).toEqual([4, { 'links:easy': 3 }]);
    await press('gift-ok');
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  test.each([[1, '★★★'], [2, '★★☆'], [4, '★★☆'], [5, '★☆☆']])('%i errori: %s', async (errors, stars) => {
    await setup();
    for (let i = 0; i < errors; i++) await drag([easy.paths[0][0]]);
    await solve();
    await finish();
    expect(screen.getByTestId('gift-body').props.children).toContain(stars);
  });

  test('a partita vinta i tocchi e l\'aiuto non fanno niente', async () => {
    await setup();
    await solve();
    const before = [...sound.played];
    await drag([easy.paths[0][0]]);
    await press('links-hint');
    expect(sound.played).toEqual(before);
    expect(note()).toBeNull();
  });
});

describe('uscita', () => {
  test('senza trascinamenti (anche dopo un aiuto) la ✨ torna indietro', async () => {
    const { store, onExit } = await setup();
    await press('links-hint');
    await press('links-back');
    await act(async () => {});
    expect((await saved(store)).coins).toBe(3);
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  test('dopo aver toccato un animale resta pagata', async () => {
    const { store } = await setup();
    await drag([easy.paths[0][0]]);
    await press('links-back');
    await press('links-leave-confirm');
    await act(async () => {});
    expect((await saved(store)).coins).toBe(2);
  });
});
