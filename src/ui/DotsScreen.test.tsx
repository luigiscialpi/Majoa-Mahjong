import { BackHandler, StyleSheet } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { serializeProgress } from '../application/progressCodec';
import { createMemorySaveStore, type SaveStore } from '../application/saveStore';
import { DOTS_CONFIG, DOTS_HINT_MS, DOTS_MESSAGE_MS, DOTS_WIN_DELAY_MS, createDots, minSpacing } from '../domain/dotsPuzzle';
import { newProgress, type Progress } from '../domain/progress';
import { PUZZLE_HINTS, type PuzzleDifficulty } from '../domain/puzzles';
import { createFakeSoundService } from '../infrastructure/audio/fakeSoundService';
import { setSoundService } from '../infrastructure/audio/soundService';
import { ANIMAL_DESIGNS } from '../infrastructure/content/puzzleAnimals';
import { LanguageProvider } from '../infrastructure/i18n';
import { Cardboard } from './Cardboard';
import { DotsBoard } from './DotsBoard';
import { DOT, PANEL, dotHitSlop } from './dotsGeometry';
import { DotsScreen } from './DotsScreen';

// Il canvas Skia e il disegno del cartone non girano nei test: si controlla cosa ricevono
jest.mock('./DotsBoard', () => ({ DotsBoard: jest.fn(() => null) }));
const boardMock = DotsBoard as unknown as jest.Mock<unknown, [{ size: number; joined: number; won: boolean; svg: unknown }]>;
jest.mock('./Cardboard', () => {
  const React = require('react'); // eslint-disable-line @typescript-eslint/no-require-imports
  const { View } = require('react-native'); // eslint-disable-line @typescript-eslint/no-require-imports
  return { Cardboard: jest.fn(({ children }: { children?: unknown }) => React.createElement(View, null, children)) };
});
const cardboardMock = Cardboard as unknown as jest.Mock<unknown, [Record<string, unknown>]>;
jest.mock('./svgs', () => ({ useTileSvgs: () => Array.from({ length: 129 }, (_, design) => ({ design })) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

jest.setTimeout(30_000);

const SEED = 3;
// La finestra dei test è 750 × 1334: il pannello è di 360
const BOARD = 360;
const SCALE = BOARD / 320;
const easy = createDots('easy', ANIMAL_DESIGNS, SEED);
const dot = (i: number) => `dots-dot-${i}`;
const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const wait = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });
const info = () => screen.getByTestId('dots-progress').props.children;
const note = () => screen.queryByTestId('dots-note')?.props.children ?? null;
const styleOf = (i: number) => StyleSheet.flatten(screen.getByTestId(dot(i)).props.style) as Record<string, unknown>;
const board = () => boardMock.mock.calls.at(-1)![0];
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
  boardMock.mockClear();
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
      <DotsScreen difficulty={difficulty} store={store} progress={progress} onProgress={onProgress} onExit={onExit} seed={SEED} />
    </LanguageProvider>,
  );
  await screen.findByTestId('dots-board');
  return { store, onProgress, onExit };
}
/** Tocca tutti i punti in ordine. */
async function joinAll(count = easy.points.length) {
  for (let i = 0; i < count; i++) await press(dot(i));
}

describe('avvio', () => {
  test('toglie 1 ✨ e scrive subito, parte da «Puntino 1/14» con tre aiuti', async () => {
    const { store } = await setup();
    expect(screen.getByTestId('dots-coins').props.children).toBe('✨ 2');
    expect((await saved(store)).coins).toBe(2);
    expect(info()).toBe('Puntino 1/14');
    expect(screen.getByTestId('dots-hint').props.accessibilityLabel).toBe('Aiuto (3)');
    expect(note()).toBeNull();
  });

  test('senza ✨ compare l\'avviso e nessun puntino', async () => {
    const progress: Progress = { ...newProgress(), coins: 0 };
    const store = createMemorySaveStore({ progress: serializeProgress(progress) });
    await render(
      <LanguageProvider initial="it">
        <DotsScreen difficulty="easy" store={store} progress={progress} onProgress={jest.fn()} onExit={jest.fn()} seed={SEED} />
      </LanguageProvider>,
    );
    expect(await screen.findByTestId('dots-notice')).toBeTruthy();
    expect(screen.queryByTestId('dots-board')).toBeNull();
  });

  test.each(['easy', 'medium', 'hard'] as const)('%s: un puntino numerato per ogni punto', async (difficulty) => {
    await setup(difficulty);
    const count = DOTS_CONFIG[difficulty].dots;
    expect(screen.getAllByTestId(/^dots-dot-\d+$/)).toHaveLength(count);
    expect(screen.getByText(String(count))).toBeTruthy();
    expect(screen.getByTestId(dot(count - 1)).props.accessibilityLabel).toBe(`Puntino ${count}`);
  });
});

describe('aspetto', () => {
  test('il pannello è un cartone crema di 360 con il canvas delle linee', async () => {
    await setup();
    expect(cardboardMock.mock.calls.at(-1)![0]).toMatchObject({ width: BOARD, height: BOARD, radius: PANEL.radius, shadow: PANEL.shadow, from: PANEL.color, to: PANEL.color });
    expect(board()).toMatchObject({ size: BOARD, joined: 0, won: false, svg: { design: easy.design } });
  });

  test('ogni puntino è centrato sul suo punto, arancio il primo e bianchi gli altri, con l\'area toccabile allargata', async () => {
    await setup();
    const side = (2 * easy.radius + DOT.stroke) * SCALE;
    easy.points.forEach(([x, y], i) => {
      const style = styleOf(i);
      expect(style).toMatchObject({ position: 'absolute', width: side, height: side, borderRadius: side / 2, borderColor: DOT.ink, backgroundColor: i === 0 ? DOT.next : DOT.fill, opacity: 1 });
      expect(style.left as number).toBeCloseTo(x * SCALE - side / 2, 8);
      expect(style.top as number).toBeCloseTo(y * SCALE - side / 2, 8);
    });
    expect(screen.getByTestId(dot(0)).props.hitSlop).toBe(dotHitSlop(minSpacing(easy.points), easy.radius, BOARD));
  });
});

describe('toccare', () => {
  test('il punto giusto diventa verde, il successivo arancio, suona «select» e avanza la linea', async () => {
    await setup();
    await press(dot(0));
    expect([styleOf(0).backgroundColor, styleOf(1).backgroundColor, styleOf(2).backgroundColor]).toEqual([DOT.done, DOT.next, DOT.fill]);
    expect(info()).toBe('Puntino 2/14');
    expect(board().joined).toBe(1);
    expect(sound.played).toEqual(['start', 'select']);
  });

  test('un punto sbagliato o già unito suona «blocked» e non avanza', async () => {
    await setup();
    await press(dot(5));
    await press(dot(0));
    await press(dot(0));
    expect(info()).toBe('Puntino 2/14');
    expect(sound.played).toEqual(['start', 'blocked', 'select', 'blocked']);
    expect(sound.haptics).toEqual(['warning', 'light', 'warning']);
  });
});

describe('aiuto', () => {
  test('cerchia di rosso il prossimo per 2,6 s, con il messaggio per 3,2 s', async () => {
    await setup();
    await press(dot(0));
    await press('dots-hint');
    expect([styleOf(1).borderColor, styleOf(1).borderWidth]).toEqual([DOT.hint, DOT.hintStroke * SCALE]);
    expect(styleOf(0).borderColor).toBe(DOT.ink);
    expect(note()).toBe('Tocca il puntino 2 · con aiuto: massimo 2 ★');
    expect(screen.getByTestId('dots-hint').props.accessibilityLabel).toBe('Aiuto (2)');
    expect(sound.played).toEqual(['start', 'select', 'select']);
    await wait(DOTS_HINT_MS - 1);
    expect(styleOf(1).borderColor).toBe(DOT.hint);
    await wait(1);
    expect(styleOf(1).borderColor).toBe(DOT.ink);
    await wait(DOTS_MESSAGE_MS - DOTS_HINT_MS);
    expect(note()).toBeNull();
  });

  test('finiti i tre aiuti: «blocked» e «Non ci sono più aiuti»', async () => {
    await setup();
    for (let n = 0; n < PUZZLE_HINTS; n++) await press('dots-hint');
    await press('dots-hint');
    expect(sound.played.slice(-1)).toEqual(['blocked']);
    expect(note()).toContain('Non ci sono più aiuti');
  });
});

describe('vittoria', () => {
  async function finish() {
    await wait(DOTS_WIN_DELAY_MS);
    await act(async () => {});
  }

  test('senza errori: la figura compare subito, l\'esito dopo 1,4 s con 3 stelle e +2 ✨, scritti', async () => {
    const { store, onExit } = await setup();
    await joinAll();
    expect(board()).toMatchObject({ joined: 14, won: true });
    expect(styleOf(3)).toMatchObject({ opacity: DOT.wonOpacity, backgroundColor: DOT.done });
    expect(info()).toBe('Puntino 14/14');
    await wait(DOTS_WIN_DELAY_MS - 1);
    expect(screen.queryByTestId('gift-body')).toBeNull();
    await wait(1);
    await act(async () => {});
    expect(screen.getByTestId('gift-body').props.children).toBe('★★★\nPrima vittoria: +2 monete');
    const after = await saved(store);
    expect([after.coins, after.puzzles]).toEqual([4, { 'dots:easy': 3 }]);
    await press('gift-ok');
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  test.each([[1, '★★☆'], [3, '★★☆'], [4, '★☆☆']])('%i errori: %s', async (errors, stars) => {
    await setup();
    for (let n = 0; n < errors; n++) await press(dot(7));
    await joinAll();
    await finish();
    expect(screen.getByTestId('gift-body').props.children).toContain(stars);
  });

  test('con un aiuto al massimo 2 stelle', async () => {
    await setup();
    await press('dots-hint');
    await joinAll();
    await finish();
    expect(screen.getByTestId('gift-body').props.children).toContain('★★☆');
  });

  test('a partita vinta i puntini e l\'aiuto non fanno niente', async () => {
    await setup();
    await joinAll();
    const before = [...sound.played];
    expect(screen.getByTestId(dot(0)).props.accessibilityState.disabled).toBe(true);
    await press(dot(0));
    await press('dots-hint');
    expect(sound.played).toEqual(before);
    expect(note()).toBeNull();
  });
});

describe('uscita', () => {
  test('senza punti uniti (anche dopo errori e un aiuto) la ✨ torna indietro', async () => {
    const { store, onExit } = await setup();
    await press(dot(5));
    await press('dots-hint');
    await press('dots-back');
    await act(async () => {});
    expect((await saved(store)).coins).toBe(3);
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  test('dopo il primo punto unito resta pagata', async () => {
    const { store } = await setup();
    await press(dot(0));
    await press('dots-back');
    await press('dots-leave-confirm');
    await act(async () => {});
    expect((await saved(store)).coins).toBe(2);
  });
});

describe('conferma all\'uscita (vale per tutti i rompicapi: `PuzzleFrame` e `usePuzzleSession`)', () => {
  test('dopo una mossa ‹ chiede conferma e non esce', async () => {
    const { onExit } = await setup();
    await press(dot(0));
    await press('dots-back');
    expect(screen.getByTestId('dots-leave')).toBeTruthy();
    expect(screen.getByText('Uscire dal rompicapo?')).toBeTruthy();
    expect(screen.getByText('La partita si perde e la ✨ spesa non torna.')).toBeTruthy();
    expect(onExit).not.toHaveBeenCalled();
  });

  test('«Resta» chiude il dialogo e la partita continua da dov\'era', async () => {
    const { onExit } = await setup();
    await press(dot(0));
    await press('dots-back');
    await press('dots-leave-stay');
    expect(screen.queryByTestId('dots-leave')).toBeNull();
    expect(info()).toBe('Puntino 2/14');
    expect(onExit).not.toHaveBeenCalled();
  });

  test('«Esci» esce una volta sola, senza rendere la ✨', async () => {
    const { store, onExit } = await setup();
    await press(dot(0));
    await press('dots-back');
    await press('dots-leave-confirm');
    await act(async () => {});
    expect(onExit).toHaveBeenCalledTimes(1);
    expect((await saved(store)).coins).toBe(2);
  });

  test('il tasto Indietro di sistema apre lo stesso dialogo', async () => {
    const spy = jest.spyOn(BackHandler, 'addEventListener');
    const { onExit } = await setup();
    await press(dot(0));
    const handler = spy.mock.calls.filter(([name]) => name === 'hardwareBackPress').at(-1)![1];
    await act(async () => {
      (handler as () => unknown)();
    });
    expect(screen.getByTestId('dots-leave')).toBeTruthy();
    expect(onExit).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  test('senza mosse non chiede niente: esce e rende la ✨', async () => {
    const { store, onExit } = await setup();
    await press('dots-back');
    await act(async () => {});
    expect(screen.queryByTestId('dots-leave')).toBeNull();
    expect(onExit).toHaveBeenCalledTimes(1);
    expect((await saved(store)).coins).toBe(3);
  });

  test('a partita vinta si esce senza conferme', async () => {
    const { onExit } = await setup();
    await joinAll();
    await wait(DOTS_WIN_DELAY_MS);
    await act(async () => {});
    await press('gift-ok');
    expect(screen.queryByTestId('dots-leave')).toBeNull();
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  test('se l\'ultimo punto arriva prima della risposta, l\'esito prende il posto della domanda', async () => {
    await setup();
    await joinAll();
    await press('dots-back');
    expect(screen.getByTestId('dots-leave')).toBeTruthy();
    await wait(DOTS_WIN_DELAY_MS);
    await act(async () => {});
    expect(screen.queryByTestId('dots-leave')).toBeNull();
    expect(screen.getByTestId('gift-body')).toBeTruthy();
  });
});
