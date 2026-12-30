import { StyleSheet } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { serializeProgress } from '../application/progressCodec';
import { createMemorySaveStore, type SaveStore } from '../application/saveStore';
import { createMissing, hintMissing, type MissingQuestion, type MissingState } from '../domain/missingPiece';
import { newProgress, type Progress } from '../domain/progress';
import type { PuzzleDifficulty } from '../domain/puzzles';
import { createFakeSoundService } from '../infrastructure/audio/fakeSoundService';
import { setSoundService } from '../infrastructure/audio/soundService';
import { ANIMAL_COLORS, ANIMAL_DESIGNS } from '../infrastructure/content/puzzleAnimals';
import { LanguageProvider } from '../infrastructure/i18n';
import { MissingDrawing, MissingOption } from './MissingPictures';
import { Cardboard } from './Cardboard';
import { MissingScreen } from './MissingScreen';
import { ShakeView } from './ShakeView';

// Il canvas di Skia non si carica nei test: si controlla cosa riceve (disegno grande e risposte)
jest.mock('./MissingPictures', () => ({ MissingDrawing: jest.fn(() => null), MissingOption: jest.fn(() => null) }));
const drawingMock = MissingDrawing as unknown as jest.Mock<null, [Parameters<typeof MissingDrawing>[0]]>;
const optionMock = MissingOption as unknown as jest.Mock<null, [Parameters<typeof MissingOption>[0]]>;

// La scossa usa Reanimated, che i test non caricano: si controlla la chiave che riceve ogni risposta
jest.mock('./ShakeView', () => ({ ShakeView: jest.fn(({ children }: { children: unknown }) => children) }));
const shakeMock = ShakeView as unknown as jest.Mock<unknown, [{ shakeKey: number }]>;

// Il cartone disegna il gradiente con Skia: si controlla cosa riceve (misure, raggio, ombra e stile di ogni riquadro)
jest.mock('./Cardboard', () => {
  const React = require('react'); // eslint-disable-line @typescript-eslint/no-require-imports
  const { View } = require('react-native'); // eslint-disable-line @typescript-eslint/no-require-imports
  return { Cardboard: jest.fn(({ children, style }: { children?: unknown; style?: unknown }) => React.createElement(View, { style }, children)) };
});
type CardboardArgs = { width: number; height: number; radius: number; shadow?: number; style?: unknown };
const cardboardMock = Cardboard as unknown as jest.Mock<unknown, [CardboardArgs]>;

// Ogni disegno è un oggetto con il suo numero, così si vede quale animale arriva a ogni risposta
const mockSvgs = Array.from({ length: 129 }, (_, id) => ({ id }));
jest.mock('./svgs', () => ({ useTileSvgs: () => mockSvgs }));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.setTimeout(30_000);

const SEED = 3;
const startOf = (difficulty: PuzzleDifficulty): MissingState => createMissing(difficulty, ANIMAL_DESIGNS, ANIMAL_COLORS, SEED);
const easy = startOf('easy');
const medium = startOf('medium');
const option = (i: number) => `missingPiece-option-${i}`;
const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const wait = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });
const wrongOf = (q: MissingQuestion) => q.options.findIndex((_, i) => i !== q.correct);
const info = () => screen.getByTestId('missingPiece-question').props.children;
const stateOf = (i: number) => screen.getByTestId(option(i)).props.accessibilityState;
const flashing = (i: number) => screen.getByTestId(option(i)).props.accessibilityValue?.text === 'Sbagliato';
const buttons = () => screen.getAllByTestId(/^missingPiece-option-\d+$/);
/** Gli ultimi dati dati al disegno grande e a ciascuna risposta. */
const drawingProps = () => drawingMock.mock.calls.slice(-1)[0][0];
/** Quante volte ogni risposta ha scosso, nell'ultimo disegno. */
const shakeKeys = () => shakeMock.mock.calls.slice(-buttons().length).map((call) => call[0].shakeKey);
/** I cartoni dell'ultimo disegno: prima il disegno grande, poi le risposte. */
const cardboards = () => cardboardMock.mock.calls.slice(-(buttons().length + 1)).map((call) => call[0]);
const opacityOf = (board: CardboardArgs) => (StyleSheet.flatten(board.style as never) as { opacity?: number } | undefined)?.opacity;
// Raggio e ombra di `.qbig` e `.opt`, letti dall'HTML dell'originale
const fs: { readFileSync(file: string, encoding: string): string } = jest.requireActual('fs');
const html = fs.readFileSync('reference/majoa-originale/Majoa Mahjong.html', 'utf8');
const rule = (selector: string) => new RegExp(`\\${selector}\\{[^}]*\\}`).exec(html)![0];
const original = (selector: string) => ({
  radius: Number(/border-radius:(\d+)px/.exec(rule(selector))![1]),
  shadow: Number(/box-shadow:0 (\d+)px 0/.exec(rule(selector))![1]),
});
const optionProps = () => optionMock.mock.calls.slice(-buttons().length).map((call) => call[0]);
const saved = async (store: SaveStore): Promise<Progress> => {
  const loaded = await store.loadProgress();
  if (!loaded.ok) throw new Error('progressi illeggibili');
  return loaded.value;
};

async function setup(coins = 3, extra: Partial<Progress> = {}, wrap: (store: SaveStore) => SaveStore = (s) => s, difficulty: PuzzleDifficulty = 'easy') {
  const progress: Progress = { ...newProgress(), coins, ...extra };
  const store = wrap(createMemorySaveStore({ progress: serializeProgress(progress) }));
  const onProgress = jest.fn();
  const onExit = jest.fn();
  await render(
    <LanguageProvider initial="it">
      <MissingScreen difficulty={difficulty} store={store} progress={progress} onProgress={onProgress} onExit={onExit} seed={SEED} />
    </LanguageProvider>,
  );
  return { store, onProgress, onExit };
}

/** Risponde giusto alle domande da `from` in poi, aspettando la pausa dopo ognuna (l'ultima compresa). */
async function solveFrom(game: MissingState, from = 0) {
  for (let n = from; n < game.questions.length; n++) {
    await press(option(game.questions[n].correct));
    await wait(650);
  }
}

beforeEach(() => {
  jest.useFakeTimers();
  drawingMock.mockClear();
  optionMock.mockClear();
  shakeMock.mockClear();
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
  test('toglie 1 ✨, la scrive subito e mostra la prima domanda con quattro risposte', async () => {
    const { store, onProgress } = await setup(3);
    expect(await screen.findByTestId(option(0))).toBeTruthy();
    expect(buttons()).toHaveLength(4);
    expect(buttons().map((b) => b.props.accessibilityLabel)).toEqual(['Animale 1', 'Animale 2', 'Animale 3', 'Animale 4']);
    expect(screen.getByTestId('missingPiece-coins').props.children).toBe('✨ 2');
    expect((await saved(store)).coins).toBe(2);
    expect(onProgress).toHaveBeenCalledWith(expect.objectContaining({ coins: 2 }));
    expect(info()).toBe('Domanda 1/4');
    expect(screen.getByTestId('missingPiece-hint').props.accessibilityLabel).toBe('Aiuto (3)');
  });

  test('il disegno grande è l\'animale della domanda con il suo quadrato, e ogni risposta il suo animale', async () => {
    await setup(3);
    await screen.findByTestId(option(0));
    const q = easy.questions[0];
    expect(drawingProps()).toMatchObject({ svg: { id: q.design }, width: 248, question: { x: q.x, y: q.y, size: 24 } });
    const options = optionProps();
    expect(options.map((p) => p.svg)).toEqual(q.options.map((id) => ({ id })));
    for (const p of options) expect(p).toMatchObject({ size: 166, question: { x: q.x, y: q.y, size: 24 } });
    expect(q.options[q.correct]).toBe(q.design);
  });

  test('finché la ✨ non è pagata le risposte non rispondono', async () => {
    const slowWrite = (store: SaveStore): SaveStore => ({ ...store, saveProgress: () => new Promise(() => {}) });
    const { onExit } = await setup(3, {}, slowWrite);
    const q0 = easy.questions[0];
    await press(option(q0.correct));
    await press(option(wrongOf(q0)));
    expect(stateOf(q0.correct).selected).toBe(false);
    expect(flashing(wrongOf(q0))).toBe(false);
    expect(stateOf(q0.correct).disabled).toBe(true);
    // uscire prima della partenza non scrive niente né rimborsa
    await press('missingPiece-back');
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  test('senza ✨ mostra l\'avviso, non mostra le risposte e non scrive', async () => {
    const { store, onExit } = await setup(0);
    expect(await screen.findByTestId('missingPiece-notice')).toBeTruthy();
    expect(screen.getByTestId('missingPiece-notice').props.children).toContain('Monete insufficienti');
    expect(screen.queryByTestId(option(0))).toBeNull();
    expect((await saved(store)).coins).toBe(0);
    await press('missingPiece-notice-exit');
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  test('se la scrittura fallisce non parte', async () => {
    const failing = (store: SaveStore): SaveStore => ({ ...store, saveProgress: async () => ({ ok: false, error: { kind: 'storage-failed', message: 'disco pieno' } }) });
    await setup(3, {}, failing);
    expect(await screen.findByTestId('missingPiece-notice')).toBeTruthy();
    expect(screen.queryByTestId(option(0))).toBeNull();
  });
});

describe('difficoltà', () => {
  test.each([
    ['easy', 'Domanda 1/4', 4, 174, 166, 24],
    ['medium', 'Domanda 1/5', 6, 114.66666666666667, 106.66666666666667, 20],
    ['hard', 'Domanda 1/6', 8, 84, 76, 16],
  ] as const)('%s: %s, %i risposte larghe %i dp (disegno dentro: %i dp), quadrato tolto di lato %i', async (difficulty, text, count, cell, side, squareSize) => {
    await setup(3, {}, (s) => s, difficulty);
    await screen.findByTestId(option(0));
    expect(info()).toBe(text);
    expect(buttons()).toHaveLength(count);
    const style = StyleSheet.flatten(screen.getByTestId(option(0)).props.style) as { width: number; height: number };
    expect(style.width).toBeCloseTo(cell, 5);
    expect(style.height).toBeCloseTo(cell, 5);
    optionProps().forEach((p) => expect(p.size).toBeCloseTo(side, 5));
    expect(drawingProps().question.size).toBe(squareSize);
  });
});

describe('cartone', () => {
  test('il disegno grande sta su un cartone con raggio e ombra di `.qbig`, largo quanto il pannello e alto come il disegno più i margini', async () => {
    await setup(3);
    await screen.findByTestId(option(0));
    const [panel] = cardboards();
    expect(original('.qbig')).toEqual({ radius: 16, shadow: 6 });
    expect(panel).toMatchObject({ width: 260, ...original('.qbig') });
    expect(panel.height).toBeCloseTo((248 * 4) / 3 + 12, 6);
  });

  test.each([
    ['easy', 4, 174],
    ['medium', 6, 114.66666666666667],
    ['hard', 8, 84],
  ] as const)('%s: ogni risposta (%i) sta su un cartone quadrato di %i dp con raggio e ombra di `.opt`', async (difficulty, count, cell) => {
    await setup(3, {}, (s) => s, difficulty);
    await screen.findByTestId(option(0));
    const options = cardboards().slice(1);
    expect(options).toHaveLength(count);
    expect(original('.opt')).toEqual({ radius: 14, shadow: 4 });
    for (const board of options) {
      expect(board.width).toBeCloseTo(cell, 5);
      expect(board.height).toBeCloseTo(cell, 5);
      expect(board).toMatchObject(original('.opt'));
    }
  });

  test('il fondo non è più sul Pressable: ci sono il cartone sotto e l\'anello sopra', async () => {
    await setup(3);
    await screen.findByTestId(option(0));
    const flat = StyleSheet.flatten(screen.getByTestId(option(0)).props.style) as Record<string, unknown>;
    expect(flat).not.toHaveProperty('backgroundColor');
    expect(flat).toMatchObject({ borderRadius: 14, borderWidth: 4, overflow: 'hidden' });
  });

  test('nessun cartone ha un\'opacità finché nessuna risposta è tolta', async () => {
    await setup(3, {}, (s) => s, 'medium');
    await screen.findByTestId(option(0));
    expect(cardboards().map(opacityOf)).toEqual(Array(7).fill(undefined));
  });
});

describe('schermo stretto', () => {
  test('disegno e risposte seguono la larghezza: 70% per il disegno, tutta meno i margini per le risposte', async () => {
    const dimensions = jest.spyOn(require('react-native'), 'useWindowDimensions').mockReturnValue({ width: 300, height: 600, scale: 2, fontScale: 1 });
    try {
      await setup(3, {}, (s) => s, 'hard');
      await screen.findByTestId(option(0));
      expect(drawingProps().width).toBe(198); // 300 × 0,7 = 210, meno 2 × 6 di margine
      expect(cardboards()[0]).toMatchObject({ width: 210 });
      expect(cardboards()[0].height).toBeCloseTo((198 * 4) / 3 + 12, 6);
      expect(cardboards().slice(1)).toHaveLength(8);
      expect(cardboards()[1]).toMatchObject({ width: 61, height: 61 }); // (300 − 32 − 3 × 8) / 4 = 61
      expect(StyleSheet.flatten(screen.getByTestId(option(0)).props.style)).toMatchObject({ width: 61 });
      expect(optionProps().map((p) => p.size)).toEqual(Array(8).fill(53));
    } finally {
      dimensions.mockRestore();
    }
  });
});

describe('risposte', () => {
  test('la giusta si colora di verde e dopo 650 ms arriva la domanda dopo', async () => {
    await setup(3, {}, (s) => s, 'medium');
    await screen.findByTestId(option(0));
    const q0 = medium.questions[0];
    await press(option(q0.correct));
    expect(stateOf(q0.correct).selected).toBe(true);
    expect(StyleSheet.flatten(screen.getByTestId(option(q0.correct)).props.style)).toMatchObject({ borderColor: '#1fbf5a' });
    expect(q0.options.every((_, i) => i === q0.correct || !stateOf(i).selected)).toBe(true);
    await wait(649);
    expect(info()).toBe('Domanda 1/5');
    expect(drawingProps().svg).toEqual({ id: q0.design });
    await wait(1);
    expect(info()).toBe('Domanda 2/5');
    const q1 = medium.questions[1];
    expect(drawingProps()).toMatchObject({ svg: { id: q1.design }, question: { x: q1.x, y: q1.y } });
    expect(optionProps().map((p) => p.svg)).toEqual(q1.options.map((id) => ({ id })));
    expect(stateOf(q1.correct).selected).toBe(false);
  });

  test('una sbagliata lampeggia in rosso per 450 ms e la domanda resta', async () => {
    await setup(3, {}, (s) => s, 'medium');
    await screen.findByTestId(option(0));
    const q0 = medium.questions[0];
    const bad = wrongOf(q0);
    await press(option(bad));
    expect(flashing(bad)).toBe(true);
    expect(q0.options.every((_, i) => i === bad || !flashing(i))).toBe(true);
    expect(StyleSheet.flatten(screen.getByTestId(option(bad)).props.style)).toMatchObject({ borderColor: '#ff5252' });
    await wait(449);
    expect(flashing(bad)).toBe(true);
    await wait(1);
    expect(flashing(bad)).toBe(false);
    expect(info()).toBe('Domanda 1/5');
    expect(stateOf(q0.correct).selected).toBe(false);
  });

  test('durante la pausa dopo la giusta le altre risposte non rispondono', async () => {
    await setup(3, {}, (s) => s, 'medium');
    await screen.findByTestId(option(0));
    const q0 = medium.questions[0];
    await press(option(q0.correct));
    await press(option(wrongOf(q0)));
    expect(flashing(wrongOf(q0))).toBe(false);
  });
});

describe('vittoria', () => {
  test('senza errori: 3 stelle, 650 ms dopo l\'ultima giusta e altri 300 ms prima dell\'esito, +2 ✨ della prima volta, scritti subito', async () => {
    const { store, onExit } = await setup(3);
    await screen.findByTestId(option(0));
    await solveFrom(easy, 0);
    // l'ultima domanda è passata e la partita è vinta: manca solo l'esito
    expect(info()).toBe('Domanda 4/4');
    expect(screen.queryByTestId('missingPiece-win')).toBeNull();
    await wait(299);
    expect(screen.queryByTestId('missingPiece-win')).toBeNull();
    await wait(1);
    await act(async () => {}); // il tempo di scrivere i progressi
    expect(screen.getByTestId('missingPiece-win')).toBeTruthy();
    expect(screen.getByTestId('gift-title').props.children).toBe('Bravo!');
    expect(screen.getByTestId('gift-body').props.children).toBe('★★★\nPrima vittoria: +2 monete');
    const after = await saved(store);
    expect(after.coins).toBe(4);
    expect(after.puzzles).toEqual({ 'missingPiece:easy': 3 });
    await press('gift-ok');
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  test('a partita vinta la domanda dell\'ultima risposta resta in vista, con la giusta in verde', async () => {
    await setup(3);
    await screen.findByTestId(option(0));
    await solveFrom(easy, 0);
    const last = easy.questions[3];
    expect(drawingProps().svg).toEqual({ id: last.design });
    expect(stateOf(last.correct).selected).toBe(true);
  });

  test.each([
    [0, '★★★'],
    [1, '★★☆'],
    [2, '★★☆'],
    [3, '★☆☆'],
    [5, '★☆☆'],
  ])('%i errori sullo stesso pezzo sbagliato, toccato ogni volta: %s', async (errors, stars) => {
    await setup(3);
    await screen.findByTestId(option(0));
    const q0 = easy.questions[0];
    for (let n = 0; n < errors; n++) await press(option(wrongOf(q0)));
    await solveFrom(easy, 0);
    await wait(300);
    await act(async () => {});
    expect(screen.getByTestId('gift-body').props.children).toBe(`${stars}\nPrima vittoria: +2 monete`);
  });

  test('gli errori di domande diverse si sommano', async () => {
    await setup(3, {}, (s) => s, 'medium');
    await screen.findByTestId(option(0));
    for (let n = 0; n < medium.questions.length; n++) {
      if (n < 3) await press(option(wrongOf(medium.questions[n])));
      await press(option(medium.questions[n].correct));
      await wait(650);
    }
    await wait(300);
    await act(async () => {});
    expect(screen.getByTestId('gift-body').props.children).toBe('★☆☆\nPrima vittoria: +2 monete');
  });

  test('rigiocando non ci sono altre ✨ e le stelle migliori restano', async () => {
    const { store } = await setup(3, { puzzles: { 'missingPiece:easy': 3 } });
    await screen.findByTestId(option(0));
    await press(option(wrongOf(easy.questions[0])));
    await solveFrom(easy, 0);
    await wait(300);
    await act(async () => {});
    expect(screen.getByTestId('gift-body').props.children).toBe('★★☆\nAncora bravo!');
    const after = await saved(store);
    expect(after.coins).toBe(2);
    expect(after.puzzles['missingPiece:easy']).toBe(3);
  });

  test('a partita finita le risposte non rispondono più', async () => {
    await setup(3);
    await screen.findByTestId(option(0));
    await solveFrom(easy, 0);
    await press(option(wrongOf(easy.questions[2])));
    expect(flashing(wrongOf(easy.questions[2]))).toBe(false);
  });
});

describe('aiuto', () => {
  test('toglie una sbagliata, la spegne e non si può più toccare', async () => {
    await setup(3, {}, (s) => s, 'medium');
    await screen.findByTestId(option(0));
    const q0 = medium.questions[0];
    const removed = hintMissing(medium)!.removed[0];
    await press('missingPiece-hint');
    expect(screen.getByTestId('missingPiece-note').props.children).toBe('È stata tolta una risposta sbagliata · con aiuto: massimo 2 ★');
    expect(screen.getByTestId('missingPiece-hint').props.accessibilityLabel).toBe('Aiuto (2)');
    expect(q0.options.map((_, i) => stateOf(i).disabled)).toEqual(q0.options.map((_, i) => i === removed));
    expect(cardboards().slice(1).map(opacityOf)).toEqual(q0.options.map((_, i) => (i === removed ? 0.22 : undefined)));
    expect(StyleSheet.flatten(screen.getByTestId(option(removed)).props.style)).not.toHaveProperty('opacity');
    await press(option(removed));
    expect(flashing(removed)).toBe(false);
  });

  test('nella domanda dopo le risposte tornano tutte attive', async () => {
    await setup(3, {}, (s) => s, 'medium');
    await screen.findByTestId(option(0));
    await press('missingPiece-hint');
    await press(option(medium.questions[0].correct));
    await wait(650);
    expect(medium.questions[1].options.map((_, i) => stateOf(i).disabled)).toEqual(Array(6).fill(false));
  });

  test('con tre sbagliate su facile, tolte tutte e tre un altro aiuto non si consuma', async () => {
    await setup(3);
    await screen.findByTestId(option(0));
    for (let i = 0; i < 3; i++) await press('missingPiece-hint');
    expect(screen.getByTestId('missingPiece-hint').props.accessibilityLabel).toBe('Aiuto (0)');
    await press('missingPiece-hint');
    expect(screen.getByTestId('missingPiece-hint').props.accessibilityLabel).toBe('Aiuto (0)');
    expect(screen.getByTestId('missingPiece-note').props.children).toContain('Non ci sono più aiuti');
  });

  test('dopo tre aiuti non ce ne sono più', async () => {
    await setup(3, {}, (s) => s, 'medium');
    await screen.findByTestId(option(0));
    for (let n = 0; n < 3; n++) await press('missingPiece-hint');
    expect(screen.getByTestId('missingPiece-hint').props.accessibilityLabel).toBe('Aiuto (0)');
    await press('missingPiece-hint');
    expect(screen.getByTestId('missingPiece-note').props.children).toContain('Non ci sono più aiuti per questo rompicapo');
  });

  test('durante la pausa dopo una giusta l\'aiuto non vale', async () => {
    await setup(3, {}, (s) => s, 'medium');
    await screen.findByTestId(option(0));
    await press(option(medium.questions[0].correct));
    await press('missingPiece-hint');
    expect(screen.getByTestId('missingPiece-hint').props.accessibilityLabel).toBe('Aiuto (3)');
    expect(screen.queryByTestId('missingPiece-note')).toBeNull();
  });

  test('con un aiuto usato la vittoria dà al massimo 2 stelle', async () => {
    await setup(3);
    await screen.findByTestId(option(0));
    await press('missingPiece-hint');
    await solveFrom(easy, 0);
    await wait(300);
    await act(async () => {});
    expect(screen.getByTestId('gift-body').props.children).toBe('★★☆\nPrima vittoria: +2 monete');
  });
});

describe('suoni, vibrazioni e scossa', () => {
  test('all\'avvio suona «start» una volta sola e non vibra; nessuna risposta scuote', async () => {
    await setup(3);
    await screen.findByTestId(option(0));
    expect(sound.played).toEqual(['start']);
    expect(sound.haptics).toEqual([]);
    expect(shakeKeys()).toEqual([0, 0, 0, 0]);
  });

  test('senza ✨ la partita non parte e non suona', async () => {
    await setup(0);
    await screen.findByTestId('missingPiece-notice');
    expect(sound.played).toEqual([]);
  });

  test('una risposta giusta fa «match_1» con la vibrazione leggera e non scuote', async () => {
    await setup(3);
    await screen.findByTestId(option(0));
    await press(option(easy.questions[0].correct));
    expect(sound.played).toEqual(['start', 'match_1']);
    expect(sound.matches).toEqual([1]);
    expect(sound.haptics).toEqual(['light']);
    expect(shakeKeys()).toEqual([0, 0, 0, 0]);
  });

  test('una risposta sbagliata fa «blocked» con la vibrazione di avvertimento e scuote solo lei', async () => {
    await setup(3, {}, (s) => s, 'medium');
    await screen.findByTestId(option(0));
    const bad = wrongOf(medium.questions[0]);
    await press(option(bad));
    expect(sound.played).toEqual(['start', 'blocked']);
    expect(sound.haptics).toEqual(['warning']);
    expect(shakeKeys()).toEqual(medium.questions[0].options.map((_, i) => (i === bad ? 1 : 0)));
  });

  test('toccare ancora lo stesso pezzo sbagliato suona e scuote di nuovo', async () => {
    await setup(3);
    await screen.findByTestId(option(0));
    const bad = wrongOf(easy.questions[0]);
    await press(option(bad));
    await press(option(bad));
    expect(sound.played).toEqual(['start', 'blocked', 'blocked']);
    expect(shakeKeys()[bad]).toBe(2);
  });

  test('con due risposte diverse sbagliate ognuna ha il suo conteggio', async () => {
    await setup(3, {}, (s) => s, 'medium');
    await screen.findByTestId(option(0));
    const q0 = medium.questions[0];
    const wrongs = q0.options.map((_, i) => i).filter((i) => i !== q0.correct);
    await press(option(wrongs[0]));
    await press(option(wrongs[1]));
    await press(option(wrongs[1]));
    const keys = shakeKeys();
    expect(keys[wrongs[0]]).toBe(1);
    expect(keys[wrongs[1]]).toBe(2);
    expect(keys[q0.correct]).toBe(0);
  });

  test('nella domanda dopo le risposte non scuotono da sole', async () => {
    await setup(3, {}, (s) => s, 'medium');
    await screen.findByTestId(option(0));
    await press(option(wrongOf(medium.questions[0])));
    await press(option(medium.questions[0].correct));
    await wait(650);
    expect(info()).toBe('Domanda 2/5');
    expect(shakeKeys().reduce((a, b) => a + b, 0)).toBe(1);
  });

  test('una risposta tolta dall\'Aiuto e le altre durante la pausa dopo la giusta non suonano né scuotono', async () => {
    await setup(3, {}, (s) => s, 'medium');
    await screen.findByTestId(option(0));
    const q0 = medium.questions[0];
    const removed = hintMissing(medium)!.removed[0];
    await press('missingPiece-hint');
    await press(option(removed));
    expect(sound.played).toEqual(['start', 'select']);
    await press(option(q0.correct));
    await press(option(wrongOf(q0)));
    expect(sound.played).toEqual(['start', 'select', 'match_1']);
    expect(shakeKeys().reduce((a, b) => a + b, 0)).toBe(0);
  });

  test('l\'Aiuto dato fa «select»; finiti gli aiuti fa «blocked» con il messaggio', async () => {
    await setup(3, {}, (s) => s, 'medium');
    await screen.findByTestId(option(0));
    for (let n = 0; n < 3; n++) await press('missingPiece-hint');
    expect(sound.played).toEqual(['start', 'select', 'select', 'select']);
    await press('missingPiece-hint');
    expect(sound.played).toEqual(['start', 'select', 'select', 'select', 'blocked']);
    expect(sound.haptics).toEqual(['light', 'light', 'light', 'warning']);
    expect(screen.getByTestId('missingPiece-note').props.children).toContain('Non ci sono più aiuti per questo rompicapo');
  });
});

describe('uscita', () => {
  test('senza aver toccato nessuna risposta la ✨ torna indietro, anche dopo un aiuto', async () => {
    const { store, onExit, onProgress } = await setup(3, {}, (s) => s, 'medium');
    await screen.findByTestId(option(0));
    await press('missingPiece-hint');
    await press('missingPiece-back');
    await act(async () => {});
    expect((await saved(store)).coins).toBe(3);
    expect(onProgress).toHaveBeenLastCalledWith(expect.objectContaining({ coins: 3 }));
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  test.each([['giusta', true], ['sbagliata', false]])('dopo una risposta %s la ✨ resta pagata', async (_name, correct) => {
    const { store, onExit } = await setup(3);
    await screen.findByTestId(option(0));
    const q0 = easy.questions[0];
    await press(option(correct ? q0.correct : wrongOf(q0)));
    await press('missingPiece-back');
    await press('missingPiece-leave-confirm');
    await act(async () => {});
    expect((await saved(store)).coins).toBe(2);
    expect(onExit).toHaveBeenCalledTimes(1);
  });
});
