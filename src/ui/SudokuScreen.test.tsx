import { StyleSheet } from 'react-native';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { serializeProgress } from '../application/progressCodec';
import { createMemorySaveStore, type SaveStore } from '../application/saveStore';
import { newProgress, type Progress } from '../domain/progress';
import { SUDOKU_ERROR_MS, createSudoku } from '../domain/sudokuPuzzle';
import { createFakeSoundService } from '../infrastructure/audio/fakeSoundService';
import { setSoundService } from '../infrastructure/audio/soundService';
import { ANIMAL_DESIGNS } from '../infrastructure/content/puzzleAnimals';
import { LanguageProvider } from '../infrastructure/i18n';
import { Cardboard } from './Cardboard';
import { MiniTile } from './miniTiles';
import { SudokuScreen } from './SudokuScreen';
import { CELL_PAD, CELL_RADIUS, ERASE_SIZE, PANEL_RADIUS, PANEL_SHADOW, PICK_RADIUS, PICK_SHADOW, SUDOKU_COLORS, sudokuLayout } from './sudokuGeometry';

// Come in `SelectionBar.test.tsx`: le miniature disegnano con Skia e Reanimated, che i test non caricano
jest.mock('./miniTiles', () => {
  const React = require('react'); // eslint-disable-line @typescript-eslint/no-require-imports
  const { View } = require('react-native'); // eslint-disable-line @typescript-eslint/no-require-imports
  return { MiniTile: jest.fn(({ slot }: { slot: unknown }) => React.createElement(View, { testID: `mini-${String(slot)}` })) };
});
const miniMock = MiniTile as unknown as jest.Mock<unknown, [{ slot: number; width: number; height: number; flat?: boolean }]>;

// Il cartone disegna il gradiente con Skia: si controlla cosa riceve (misure, raggio, ombra e colori di ogni riquadro)
jest.mock('./Cardboard', () => {
  const React = require('react'); // eslint-disable-line @typescript-eslint/no-require-imports
  const { View } = require('react-native'); // eslint-disable-line @typescript-eslint/no-require-imports
  return { Cardboard: jest.fn(({ children }: { children?: unknown }) => React.createElement(View, null, children)) };
});
type CardboardArgs = { width: number; height: number; radius: number; shadow?: number; from?: string; to?: string };
const cardboardMock = Cardboard as unknown as jest.Mock<unknown, [CardboardArgs]>;

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.setTimeout(20_000);

const SEED = 3;
const board = createSudoku('easy', ANIMAL_DESIGNS, SEED);
const blanks = board.grid.flatMap((v, i) => (v < 0 ? [i] : []));
const given = board.fixed.findIndex(Boolean);
const wrongValue = (i: number) => (board.solution[i] + 1) % 4;

const cell = (i: number) => `sudoku-cell-${i}`;
const pick = (v: number) => `sudoku-pick-${v}`;
const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const isSelected = (i: number) => screen.getByTestId(cell(i)).props.accessibilityState.selected === true;
const hasAnimal = (i: number, v: number) => within(screen.getByTestId(cell(i))).queryByTestId(`mini-${board.symbols[v]}`) !== null;
const isEmpty = (i: number) => within(screen.getByTestId(cell(i))).queryByTestId(/^mini-/) === null;
const wait = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });
const saved = async (store: SaveStore): Promise<Progress> => {
  const loaded = await store.loadProgress();
  if (!loaded.ok) throw new Error('progressi illeggibili');
  return loaded.value;
};

async function fillCell(i: number) {
  await press(cell(i));
  await press(pick(board.solution[i]));
}
async function solveAll() {
  for (const i of blanks) await fillCell(i);
}

async function setup(coins = 3, extra: Partial<Progress> = {}, wrap: (store: SaveStore) => SaveStore = (s) => s) {
  const progress: Progress = { ...newProgress(), coins, ...extra };
  const store = wrap(createMemorySaveStore({ progress: serializeProgress(progress) }));
  const onProgress = jest.fn();
  const onExit = jest.fn();
  await render(
    <LanguageProvider initial="it">
      <SudokuScreen difficulty="easy" store={store} progress={progress} onProgress={onProgress} onExit={onExit} seed={SEED} />
    </LanguageProvider>,
  );
  return { store, onProgress, onExit };
}

beforeEach(() => {
  jest.useFakeTimers();
  miniMock.mockClear();
  cardboardMock.mockClear();
});
afterEach(() => jest.useRealTimers());

// Suoni e vibrazioni vanno a un servizio finto che li registra
let sound = createFakeSoundService();
beforeEach(() => {
  sound = createFakeSoundService();
  setSoundService(sound.service);
});
afterEach(() => setSoundService(null));

describe('avvio', () => {
  test('toglie 1 ✨, la scrive subito e mostra la griglia 4×4 con le caselle date', async () => {
    const { store, onProgress } = await setup(3);
    expect(await screen.findByTestId(cell(15))).toBeTruthy();
    expect(screen.queryByTestId(cell(16))).toBeNull();
    expect(screen.getByTestId('sudoku-coins').props.children).toBe('✨ 2');
    expect((await saved(store)).coins).toBe(2);
    expect(onProgress).toHaveBeenCalledWith(expect.objectContaining({ coins: 2 }));
    expect(screen.getByTestId('sudoku-errors').props.children).toBe('Errori: 0');
    expect(screen.getByTestId('sudoku-hint').props.accessibilityLabel).toBe('Aiuto (3)');
    expect(blanks).toHaveLength(6);
    for (let i = 0; i < 16; i++) expect(isEmpty(i)).toBe(blanks.includes(i));
  });

  test('senza ✨ mostra l\'avviso, non mostra la griglia e non scrive', async () => {
    const { store, onExit } = await setup(0);
    expect(await screen.findByTestId('sudoku-notice')).toBeTruthy();
    expect(screen.getByTestId('sudoku-notice').props.children).toContain('Monete insufficienti');
    expect(screen.queryByTestId(cell(0))).toBeNull();
    expect((await saved(store)).coins).toBe(0);
    await press('sudoku-notice-exit');
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  test('se la scrittura fallisce non parte', async () => {
    const failing = (store: SaveStore): SaveStore => ({ ...store, saveProgress: async () => ({ ok: false, error: { kind: 'storage-failed', message: 'disco pieno' } }) });
    await setup(3, {}, failing);
    expect(await screen.findByTestId('sudoku-notice')).toBeTruthy();
    expect(screen.queryByTestId(cell(0))).toBeNull();
  });
});

describe('scegliere e mettere gli animali', () => {
  test('una casella vuota si sceglie, una data dall\'inizio no', async () => {
    await setup();
    await screen.findByTestId(cell(0));
    await press(cell(given));
    expect(isSelected(given)).toBe(false);
    await press(cell(blanks[0]));
    expect(isSelected(blanks[0])).toBe(true);
    await press(cell(blanks[1]));
    expect([isSelected(blanks[0]), isSelected(blanks[1])]).toEqual([false, true]);
  });

  test('l\'animale giusto entra e la casella resta scelta', async () => {
    await setup();
    await screen.findByTestId(cell(0));
    const i = blanks[0];
    await fillCell(i);
    expect(hasAnimal(i, board.solution[i])).toBe(true);
    expect(isSelected(i)).toBe(true);
    expect(screen.getByTestId('sudoku-errors').props.children).toBe('Errori: 0');
  });

  test('uno sbagliato non entra, conta un errore e la casella lo segnala per 0,45 s', async () => {
    await setup();
    await screen.findByTestId(cell(0));
    const i = blanks[blanks.length - 1]; // non la prima casella, così si vede che lampeggia quella scelta
    await press(cell(i));
    await press(pick(wrongValue(i)));
    expect(isEmpty(i)).toBe(true);
    expect(screen.getByTestId('sudoku-errors').props.children).toBe('Errori: 1');
    expect(screen.getByTestId(cell(i)).props.accessibilityValue).toEqual({ text: 'Sbagliato' });
    await wait(449);
    expect(screen.getByTestId(cell(i)).props.accessibilityValue).toEqual({ text: 'Sbagliato' });
    await wait(1);
    expect(screen.getByTestId(cell(i)).props.accessibilityValue?.text).toBeUndefined();
  });

  test('senza casella scelta toccare un animale non fa niente', async () => {
    await setup();
    await screen.findByTestId(cell(0));
    await press(pick(0));
    expect(screen.getByTestId('sudoku-errors').props.children).toBe('Errori: 0');
    expect(blanks.every(isEmpty)).toBe(true);
  });

  test('la gomma svuota una casella', async () => {
    await setup();
    await screen.findByTestId(cell(0));
    const i = blanks[0];
    await fillCell(i);
    await press('sudoku-erase');
    expect(isEmpty(i)).toBe(true);
  });
});

describe('vittoria', () => {
  test('senza errori: 3 stelle, +2 ✨ della prima volta, scritti subito', async () => {
    const { store, onExit } = await setup(3);
    await screen.findByTestId(cell(0));
    await solveAll();
    expect(screen.queryByTestId('sudoku-win')).toBeNull();
    await wait(399);
    expect(screen.queryByTestId('sudoku-win')).toBeNull();
    await wait(1);
    await act(async () => {}); // il tempo di scrivere i progressi
    expect(screen.getByTestId('sudoku-win')).toBeTruthy();
    expect(screen.getByTestId('gift-title').props.children).toBe('Bravo!');
    expect(screen.getByTestId('gift-body').props.children).toBe('★★★\nPrima vittoria: +2 monete');
    const after = await saved(store);
    expect(after.coins).toBe(4);
    expect(after.puzzles).toEqual({ 'sudoku:easy': 3 });
    await press('gift-ok');
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  test.each([[1, '★★☆'], [2, '★★☆'], [3, '★☆☆']])('con %i errori: %s', async (errors, stars) => {
    await setup(3);
    await screen.findByTestId(cell(0));
    for (let k = 0; k < errors; k++) {
      await press(cell(blanks[0]));
      await press(pick(wrongValue(blanks[0])));
    }
    await solveAll();
    await wait(400);
    await act(async () => {});
    expect(screen.getByTestId('gift-body').props.children).toBe(`${stars}\nPrima vittoria: +2 monete`);
  });

  test('rigiocando non ci sono altre ✨', async () => {
    const { store } = await setup(3, { puzzles: { 'sudoku:easy': 3 } });
    await screen.findByTestId(cell(0));
    await solveAll();
    await wait(400);
    await act(async () => {});
    expect(screen.getByTestId('gift-body').props.children).toBe('★★★\nAncora bravo!');
    expect((await saved(store)).coins).toBe(2);
  });

  test('a partita vinta le caselle e gli animali non rispondono più', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    await solveAll();
    await press(pick(wrongValue(blanks[blanks.length - 1])));
    expect(screen.getByTestId('sudoku-errors').props.children).toBe('Errori: 0');
  });
});

describe('aiuto', () => {
  test('riempie una casella a caso, dice che le stelle arrivano a 2 e ne restano due', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    await press('sudoku-hint');
    expect(blanks.filter((i) => !isEmpty(i))).toHaveLength(1);
    expect(screen.getByTestId('sudoku-note').props.children).toBe('È stata riempita una casella · con aiuto: massimo 2 ★');
    expect(screen.getByTestId('sudoku-hint').props.accessibilityLabel).toBe('Aiuto (2)');
  });

  test('con un aiuto usato la vittoria dà al massimo 2 stelle', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    await press('sudoku-hint');
    await solveAll();
    await wait(400);
    await act(async () => {});
    expect(screen.getByTestId('gift-body').props.children).toBe('★★☆\nPrima vittoria: +2 monete');
  });

  test('dopo tre aiuti non ce ne sono più', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    for (let n = 0; n < 3; n++) await press('sudoku-hint');
    expect(screen.getByTestId('sudoku-hint').props.accessibilityLabel).toBe('Aiuto (0)');
    await press('sudoku-hint');
    expect(screen.getByTestId('sudoku-note').props.children).toContain('Non ci sono più aiuti per questo rompicapo');
  });
});

describe('suoni e vibrazioni', () => {
  test('all\'avvio suona «start» una volta sola e non vibra', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    expect(sound.played).toEqual(['start']);
    expect(sound.haptics).toEqual([]);
  });

  test('una casella data non si sceglie e non suona; una vuota fa «select» con la vibrazione leggera', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    await press(cell(given));
    expect(sound.played).toEqual(['start']);
    await press(cell(blanks[0]));
    expect(sound.played).toEqual(['start', 'select']);
    expect(sound.haptics).toEqual(['light']);
  });

  test('un animale giusto fa «match_1» con la vibrazione leggera', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    await fillCell(blanks[0]);
    expect(sound.played).toEqual(['start', 'select', 'match_1']);
    expect(sound.matches).toEqual([1]);
    expect(sound.haptics).toEqual(['light', 'light']);
  });

  test('un animale sbagliato fa «blocked» con la vibrazione di avvertimento', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    await press(cell(blanks[0]));
    await press(pick(wrongValue(blanks[0])));
    expect(sound.played).toEqual(['start', 'select', 'blocked']);
    expect(sound.haptics).toEqual(['light', 'warning']);
  });

  test('cancellare è silenzioso, come scegliere un animale senza una casella', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    await press(pick(0));
    expect(sound.played).toEqual(['start']);
    await fillCell(blanks[0]);
    await press(cell(blanks[0]));
    const before = [...sound.played];
    await press('sudoku-erase');
    expect(sound.played).toEqual(before);
    expect(isEmpty(blanks[0])).toBe(true);
  });

  test('l\'Aiuto dato fa «select»; finiti gli aiuti fa «blocked» con il messaggio', async () => {
    expect(blanks.length).toBeGreaterThan(3);
    await setup(3);
    await screen.findByTestId(cell(0));
    for (let n = 0; n < 3; n++) await press('sudoku-hint');
    expect(sound.played).toEqual(['start', 'select', 'select', 'select']);
    await press('sudoku-hint');
    expect(sound.played).toEqual(['start', 'select', 'select', 'select', 'blocked']);
    expect(sound.haptics).toEqual(['light', 'light', 'light', 'warning']);
    expect(screen.getByTestId('sudoku-note').props.children).toContain('Non ci sono più aiuti per questo rompicapo');
  });
});

// L'ultimo disegno: il pannello, poi i quattro animali e la gomma
const cardboards = () => cardboardMock.mock.calls.slice(-6).map((call) => call[0]);
const styleOf = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style) as Record<string, unknown>;
const layout = sudokuLayout(750); // la larghezza dello schermo nei test

describe('cartone e colori', () => {
  test('il pannello della griglia è un cartone a tinta unita `#fff7dd`, di raggio 14 e ombra 5, grande quanto la griglia più il margine', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    const [panel] = cardboards();
    expect(panel).toMatchObject({ width: layout.panelW, height: layout.panelH, radius: PANEL_RADIUS, shadow: PANEL_SHADOW, from: SUDOKU_COLORS.panel, to: SUDOKU_COLORS.panel });
    expect([PANEL_RADIUS, PANEL_SHADOW]).toEqual([14, 5]);
  });

  test('i quattro animali e la gomma stanno su un cartone di raggio 14 e ombra 4, col gradiente di sempre', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    const picks = cardboards().slice(1);
    expect(picks).toHaveLength(5);
    for (const board of picks) {
      expect(board).toMatchObject({ width: layout.pickW, height: layout.pickH, radius: PICK_RADIUS, shadow: PICK_SHADOW });
      expect(board.from).toBeUndefined();
      expect(board.to).toBeUndefined();
    }
  });

  test('le caselle hanno la misura di sempre, crema `#fffdf3` se vuote e `#f1e5c0` se date', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    expect(styleOf(cell(blanks[0]))).toMatchObject({ width: layout.cellW, height: layout.cellH, backgroundColor: SUDOKU_COLORS.cell, borderRadius: CELL_RADIUS, borderWidth: 0 });
    expect(styleOf(cell(given))).toMatchObject({ backgroundColor: SUDOKU_COLORS.fixed });
  });

  test('i tasti non hanno più il fondo piatto: ce l\'ha il cartone dietro', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    for (const id of [pick(0), pick(3), 'sudoku-erase']) {
      expect(styleOf(id)).toMatchObject({ width: layout.pickW, height: layout.pickH, borderRadius: PICK_RADIUS });
      expect(styleOf(id)).not.toHaveProperty('backgroundColor');
    }
  });

  test('i disegni sono miniature piatte, con il margine di 2 attorno: nelle caselle date, in quelle riempite e sui tasti', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    await fillCell(blanks[0]);
    const calls = miniMock.mock.calls.map((c) => c[0]);
    expect(calls.length).toBeGreaterThan(0);
    for (const props of calls) expect(props.flat).toBe(true);
    const inCells = calls.filter((p) => p.width === layout.cellW - 2 * CELL_PAD);
    const onPicks = calls.filter((p) => p.width === layout.pickW - 2 * CELL_PAD);
    expect(inCells.length).toBeGreaterThan(0);
    expect(onPicks.length).toBeGreaterThan(0);
    expect(inCells.every((p) => p.height === layout.cellH - 2 * CELL_PAD)).toBe(true);
    expect(onPicks.every((p) => p.height === layout.pickH - 2 * CELL_PAD)).toBe(true);
  });

  test('la gomma ha il simbolo di 26 in `#7a5a20`', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    expect(StyleSheet.flatten(screen.getByText('⌫').props.style)).toMatchObject({ fontSize: ERASE_SIZE, color: SUDOKU_COLORS.erase });
    expect(ERASE_SIZE).toBe(26);
  });
});

describe('anello delle caselle', () => {
  const ring = (i: number) => styleOf(`sudoku-ring-${i}`);

  test('di solito sottile e beige, dentro la casella e senza toccare i tocchi', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    expect(ring(blanks[0])).toMatchObject({ borderWidth: 1.5, borderColor: SUDOKU_COLORS.ring, borderRadius: CELL_RADIUS, position: 'absolute' });
    expect(ring(given)).toMatchObject({ borderWidth: 1.5, borderColor: SUDOKU_COLORS.ring });
    expect(screen.getByTestId(`sudoku-ring-${blanks[0]}`).props.pointerEvents).toBe('none');
  });

  test('la casella scelta ha l\'anello di 4 arancione `#ff9a2e`, le altre no', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    await press(cell(blanks[0]));
    expect(ring(blanks[0])).toMatchObject({ borderWidth: 4, borderColor: SUDOKU_COLORS.selected });
    expect(ring(blanks[1])).toMatchObject({ borderWidth: 1.5, borderColor: SUDOKU_COLORS.ring });
  });

  test('un animale sbagliato dà alla casella l\'anello di 4 rosso `#ff5252` per 450 ms e poi torna quello di prima', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    await press(cell(blanks[0]));
    await press(pick(wrongValue(blanks[0])));
    expect(ring(blanks[0])).toMatchObject({ borderWidth: 4, borderColor: SUDOKU_COLORS.wrong });
    await wait(SUDOKU_ERROR_MS - 1);
    expect(ring(blanks[0])).toMatchObject({ borderColor: SUDOKU_COLORS.wrong });
    await wait(1);
    expect(ring(blanks[0])).toMatchObject({ borderWidth: 4, borderColor: SUDOKU_COLORS.selected });
  });

  test('la casella sbagliata non ha più il fondo rosso: resta crema', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    await press(cell(blanks[0]));
    await press(pick(wrongValue(blanks[0])));
    expect(styleOf(cell(blanks[0]))).toMatchObject({ backgroundColor: SUDOKU_COLORS.cell });
  });
});

describe('uscita', () => {
  test('senza aver messo niente la ✨ torna indietro, anche dopo aver scelto una casella o usato un aiuto', async () => {
    const { store, onExit, onProgress } = await setup(3);
    await screen.findByTestId(cell(0));
    await press(cell(blanks[0]));
    await press('sudoku-hint');
    await press('sudoku-back');
    await act(async () => {});
    expect((await saved(store)).coins).toBe(3);
    expect(onProgress).toHaveBeenLastCalledWith(expect.objectContaining({ coins: 3 }));
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  test('dopo un animale messo, anche sbagliato, la ✨ resta pagata', async () => {
    const { store, onExit } = await setup(3);
    await screen.findByTestId(cell(0));
    await press(cell(blanks[0]));
    await press(pick(wrongValue(blanks[0])));
    await press('sudoku-back');
    await press('sudoku-leave-confirm');
    await act(async () => {});
    expect((await saved(store)).coins).toBe(2);
    expect(onExit).toHaveBeenCalledTimes(1);
  });
});
