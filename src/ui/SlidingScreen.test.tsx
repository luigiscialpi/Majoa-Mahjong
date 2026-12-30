import { StyleSheet } from 'react-native';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { serializeProgress } from '../application/progressCodec';
import { createMemorySaveStore, type SaveStore } from '../application/saveStore';
import { newProgress, type Progress } from '../domain/progress';
import { createSliding, hintSliding, isNextToBlank, moveSliding, slidingBlank, type SlidingState } from '../domain/slidingPuzzle';
import { createFakeSoundService } from '../infrastructure/audio/fakeSoundService';
import { setSoundService } from '../infrastructure/audio/soundService';
import { ANIMAL_DESIGNS } from '../infrastructure/content/puzzleAnimals';
import { LanguageProvider } from '../infrastructure/i18n';
import { SlidingBoard } from './SlidingBoard';
import { SlidingScreen } from './SlidingScreen';

// Il canvas di Skia non si carica nei test: si controlla cosa riceve (tavola e modello)
jest.mock('./SlidingBoard', () => ({ SlidingBoard: jest.fn(() => null) }));
const boardMock = SlidingBoard as unknown as jest.Mock<null, [Parameters<typeof SlidingBoard>[0]]>;

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.setTimeout(30_000);

const SEED = 3;
const start: SlidingState = createSliding('easy', ANIMAL_DESIGNS, SEED);
const blank = slidingBlank(start);
const cell = (i: number) => `sliding-cell-${i}`;
const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const wait = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });
const isSelected = (i: number) => screen.getByTestId(cell(i)).props.accessibilityState.selected === true;
/** Gli ultimi dati dati alla tavola di gioco o al modello. */
const boardProps = (model: boolean) => [...boardMock.mock.calls].reverse().map((call) => call[0]).find((props) => Boolean(props.drawBlank) === model)!;
const saved = async (store: SaveStore): Promise<Progress> => {
  const loaded = await store.loadProgress();
  if (!loaded.ok) throw new Error('progressi illeggibili');
  return loaded.value;
};

/** Le caselle da toccare per risolvere nel minor numero di mosse (ricerca in ampiezza: 181.440 stati al massimo). */
function shortestSolution(board: readonly number[], columns: number, rows: number): number[] {
  const goal = board.map((_, i) => i).join(',');
  const parents = new Map<string, { from: string; cell: number }>([[board.join(','), { from: '', cell: -1 }]]);
  const queue: number[][] = [board.slice()];
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    const key = current.join(',');
    if (key === goal) break;
    const at = current.indexOf(board.length - 1);
    const r = Math.floor(at / columns);
    const c = at % columns;
    const near = [r > 0 ? at - columns : -1, r < rows - 1 ? at + columns : -1, c > 0 ? at - 1 : -1, c < columns - 1 ? at + 1 : -1].filter((x) => x >= 0);
    for (const next of near) {
      const moved = current.slice();
      moved[at] = moved[next];
      moved[next] = board.length - 1;
      const nextKey = moved.join(',');
      if (!parents.has(nextKey)) {
        parents.set(nextKey, { from: key, cell: next });
        queue.push(moved);
      }
    }
  }
  const path: number[] = [];
  for (let key = goal; parents.get(key)!.cell >= 0; key = parents.get(key)!.from) path.push(parents.get(key)!.cell);
  return path.reverse();
}

async function setup(coins = 3, extra: Partial<Progress> = {}, wrap: (store: SaveStore) => SaveStore = (s) => s) {
  const progress: Progress = { ...newProgress(), coins, ...extra };
  const store = wrap(createMemorySaveStore({ progress: serializeProgress(progress) }));
  const onProgress = jest.fn();
  const onExit = jest.fn();
  await render(
    <LanguageProvider initial="it">
      <SlidingScreen difficulty="easy" store={store} progress={progress} onProgress={onProgress} onExit={onExit} seed={SEED} />
    </LanguageProvider>,
  );
  return { store, onProgress, onExit };
}

async function tapAll(cells: readonly number[]) {
  for (const c of cells) await press(cell(c));
}

beforeEach(() => {
  jest.useFakeTimers();
  boardMock.mockClear();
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
  test('toglie 1 ✨, la scrive subito e mostra la tavola 3×3 con il modello', async () => {
    const { store, onProgress } = await setup(3);
    expect(await screen.findByTestId(cell(8))).toBeTruthy();
    expect(screen.queryByTestId(cell(9))).toBeNull();
    expect(screen.getByTestId('sliding-coins').props.children).toBe('✨ 2');
    expect((await saved(store)).coins).toBe(2);
    expect(onProgress).toHaveBeenCalledWith(expect.objectContaining({ coins: 2 }));
    expect(screen.getByTestId('sliding-moves').props.children).toBe('Mosse: 0');
    expect(screen.getByTestId('sliding-hint').props.accessibilityLabel).toBe('Aiuto (3)');
    expect(boardProps(false)).toMatchObject({ columns: 3, rows: 3, board: start.board });
    expect(boardProps(true)).toMatchObject({ columns: 3, rows: 3, board: [0, 1, 2, 3, 4, 5, 6, 7, 8], drawBlank: true, gap: 0 });
    expect(screen.getByText('Il disegno da ricomporre')).toBeTruthy();
  });

  test('il contenitore della tavola ha sotto lo spazio per l\'ombra delle cartoline', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    expect(StyleSheet.flatten(screen.getByTestId('sliding-board').props.style)).toMatchObject({ width: 360, height: 363 });
  });

  test('senza ✨ mostra l\'avviso, non mostra la tavola e non scrive', async () => {
    const { store, onExit } = await setup(0);
    expect(await screen.findByTestId('sliding-notice')).toBeTruthy();
    expect(screen.getByTestId('sliding-notice').props.children).toContain('Monete insufficienti');
    expect(screen.queryByTestId(cell(0))).toBeNull();
    expect((await saved(store)).coins).toBe(0);
    await press('sliding-notice-exit');
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  test('se la scrittura fallisce non parte', async () => {
    const failing = (store: SaveStore): SaveStore => ({ ...store, saveProgress: async () => ({ ok: false, error: { kind: 'storage-failed', message: 'disco pieno' } }) });
    await setup(3, {}, failing);
    expect(await screen.findByTestId('sliding-notice')).toBeTruthy();
    expect(screen.queryByTestId(cell(0))).toBeNull();
  });

  test('ogni pezzo porta il suo numero, il vuoto no', async () => {
    await setup();
    await screen.findByTestId(cell(0));
    start.board.forEach((piece, i) => {
      const inside = within(screen.getByTestId(cell(i)));
      if (piece === blank) expect(inside.queryByText(/^\d+$/)).toBeNull();
      else expect(inside.getByText(String(piece + 1))).toBeTruthy();
    });
  });
});

describe('tavola', () => {
  test('le nove caselle coprono la tavola quadrata, una accanto all\'altra', async () => {
    await setup();
    await screen.findByTestId(cell(0));
    const frame = (i: number) => StyleSheet.flatten(screen.getByTestId(cell(i)).props.style);
    const side = frame(0).width as number;
    expect(side).toBe(120); // la tavola è larga al massimo 360 dp
    expect(frame(0)).toMatchObject({ left: 0, top: 0, width: side, height: side });
    expect(frame(4)).toMatchObject({ left: side, top: side });
    expect(frame(5)).toMatchObject({ left: 2 * side, top: side });
    expect(frame(6)).toMatchObject({ left: 0, top: 2 * side });
    expect(boardProps(false).size).toBe(3 * side);
  });
});

describe('muovere i pezzi', () => {
  test('un pezzo accanto al vuoto scorre, uno lontano no', async () => {
    await setup();
    await screen.findByTestId(cell(0));
    const near = start.board.findIndex((_, i) => isNextToBlank(start, i));
    const far = start.board.findIndex((piece, i) => piece !== blank && !isNextToBlank(start, i));
    await press(cell(far));
    expect(screen.getByTestId('sliding-moves').props.children).toBe('Mosse: 0');
    expect(boardProps(false).board).toEqual(start.board);
    await press(cell(near));
    expect(screen.getByTestId('sliding-moves').props.children).toBe('Mosse: 1');
    expect(boardProps(false).board).toEqual(moveSliding(start, near).board);
    expect(boardProps(true).board).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });
});

describe('vittoria', () => {
  test('rifacendo la strada del mescolamento: 70 mosse, 2 stelle, +2 ✨ della prima volta, scritti subito', async () => {
    const { store, onExit } = await setup(3);
    await screen.findByTestId(cell(0));
    await tapAll(start.solution);
    expect(screen.getByTestId('sliding-moves').props.children).toBe('Mosse: 70');
    expect(screen.queryByTestId('sliding-win')).toBeNull();
    await wait(349);
    expect(screen.queryByTestId('sliding-win')).toBeNull();
    await wait(1);
    await act(async () => {}); // il tempo di scrivere i progressi
    expect(screen.getByTestId('sliding-win')).toBeTruthy();
    expect(screen.getByTestId('gift-title').props.children).toBe('Bravo!');
    expect(screen.getByTestId('gift-body').props.children).toBe('★★☆\nPrima vittoria: +2 monete');
    const after = await saved(store);
    expect(after.coins).toBe(4);
    expect(after.puzzles).toEqual({ 'sliding:easy': 2 });
    await press('gift-ok');
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  test('con la strada più corta: 3 stelle', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    const shortest = shortestSolution(start.board, 3, 3);
    expect(shortest.length).toBeLessThanOrEqual(31);
    await tapAll(shortest);
    await wait(350);
    await act(async () => {});
    expect(screen.getByTestId('gift-body').props.children).toBe('★★★\nPrima vittoria: +2 monete');
  });

  test('girando a vuoto 86 mosse prima: 1 stella', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    const near = start.board.findIndex((_, i) => isNextToBlank(start, i));
    const blankCell = start.board.indexOf(blank);
    for (let n = 0; n < 43; n++) await tapAll([near, blankCell]);
    expect(boardProps(false).board).toEqual(start.board);
    await tapAll(start.solution);
    await wait(350);
    await act(async () => {});
    expect(screen.getByTestId('gift-body').props.children).toBe('★☆☆\nPrima vittoria: +2 monete');
  });

  test('rigiocando non ci sono altre ✨', async () => {
    const { store } = await setup(3, { puzzles: { 'sliding:easy': 3 } });
    await screen.findByTestId(cell(0));
    await tapAll(start.solution);
    await wait(350);
    await act(async () => {});
    expect(screen.getByTestId('gift-body').props.children).toBe('★★☆\nAncora bravo!');
    const after = await saved(store);
    expect(after.coins).toBe(2);
    expect(after.puzzles['sliding:easy']).toBe(3);
  });

  test('a partita finita i pezzi non rispondono più', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    await tapAll(start.solution);
    const near = 7; // accanto al vuoto in basso a destra
    await press(cell(near));
    expect(screen.getByTestId('sliding-moves').props.children).toBe('Mosse: 70');
  });
});

describe('aiuto', () => {
  test('evidenzia il pezzo da sistemare e dove va, finché non si fa una mossa', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    const expected = hintSliding(start)!;
    await press('sliding-hint');
    expect(screen.getByTestId('sliding-note').props.children).toBe(`Metti a posto il pezzo ${expected.piece + 1}: guarda dove va · con aiuto: massimo 2 ★`);
    expect(isSelected(expected.from)).toBe(true);
    expect(isSelected(expected.to)).toBe(true);
    expect(start.board.every((_, i) => i === expected.from || i === expected.to || !isSelected(i))).toBe(true);
    expect(screen.getByTestId('sliding-hint').props.accessibilityLabel).toBe('Aiuto (2)');
    expect(boardProps(false).board).toEqual(start.board);
    await press(cell(start.board.findIndex((_, i) => isNextToBlank(start, i))));
    expect(start.board.some((_, i) => isSelected(i))).toBe(false);
  });

  test('con un aiuto usato la vittoria dà al massimo 2 stelle', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    await press('sliding-hint');
    await tapAll(shortestSolution(start.board, 3, 3));
    await wait(350);
    await act(async () => {});
    expect(screen.getByTestId('gift-body').props.children).toBe('★★☆\nPrima vittoria: +2 monete');
  });

  test('dopo tre aiuti non ce ne sono più', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    for (let n = 0; n < 3; n++) await press('sliding-hint');
    expect(screen.getByTestId('sliding-hint').props.accessibilityLabel).toBe('Aiuto (0)');
    await press('sliding-hint');
    expect(screen.getByTestId('sliding-note').props.children).toContain('Non ci sono più aiuti per questo rompicapo');
  });
});

describe('suoni e vibrazioni', () => {
  const cells = Array.from({ length: start.board.length }, (_, i) => i);
  const nextToBlank = cells.find((c) => isNextToBlank(start, c))!;
  const farFromBlank = cells.find((c) => c !== blank && !isNextToBlank(start, c))!;

  test('all\'avvio suona «start» una volta sola e non vibra', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    expect(sound.played).toEqual(['start']);
    expect(sound.haptics).toEqual([]);
  });

  test('un pezzo che si muove fa «select» con la vibrazione leggera', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    await press(cell(nextToBlank));
    expect(sound.played).toEqual(['start', 'select']);
    expect(sound.haptics).toEqual(['light']);
  });

  test('una casella lontana dal vuoto fa «blocked» con la vibrazione di avvertimento', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    await press(cell(farFromBlank));
    expect(sound.played).toEqual(['start', 'blocked']);
    expect(sound.haptics).toEqual(['warning']);
  });

  test('anche toccare il vuoto fa «blocked»', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    await press(cell(blank));
    expect(sound.played).toEqual(['start', 'blocked']);
  });

  test('l\'Aiuto dato fa «select»; finiti gli aiuti fa «blocked» con il messaggio', async () => {
    await setup(3);
    await screen.findByTestId(cell(0));
    for (let n = 0; n < 3; n++) await press('sliding-hint');
    expect(sound.played).toEqual(['start', 'select', 'select', 'select']);
    await press('sliding-hint');
    expect(sound.played).toEqual(['start', 'select', 'select', 'select', 'blocked']);
    expect(sound.haptics).toEqual(['light', 'light', 'light', 'warning']);
    expect(screen.getByTestId('sliding-note').props.children).toContain('Non ci sono più aiuti per questo rompicapo');
  });
});

describe('uscita', () => {
  test('senza aver mosso niente la ✨ torna indietro, anche dopo un tocco inutile o un aiuto', async () => {
    const { store, onExit, onProgress } = await setup(3);
    await screen.findByTestId(cell(0));
    const far = start.board.findIndex((piece, i) => piece !== blank && !isNextToBlank(start, i));
    await press(cell(far));
    await press('sliding-hint');
    await press('sliding-back');
    await act(async () => {});
    expect((await saved(store)).coins).toBe(3);
    expect(onProgress).toHaveBeenLastCalledWith(expect.objectContaining({ coins: 3 }));
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  test('dopo una mossa la ✨ resta pagata', async () => {
    const { store, onExit } = await setup(3);
    await screen.findByTestId(cell(0));
    await press(cell(start.board.findIndex((_, i) => isNextToBlank(start, i))));
    await press('sliding-back');
    await press('sliding-leave-confirm');
    await act(async () => {});
    expect((await saved(store)).coins).toBe(2);
    expect(onExit).toHaveBeenCalledTimes(1);
  });
});
