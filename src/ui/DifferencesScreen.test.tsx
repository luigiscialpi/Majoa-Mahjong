import { StyleSheet } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { serializeProgress } from '../application/progressCodec';
import { createMemorySaveStore, type SaveStore } from '../application/saveStore';
import { DIFFERENCES_CONFIG, DIFFERENCES_ERROR_MS, DIFFERENCES_HINT_MS, DIFFERENCES_WIN_DELAY_MS, SMALL_SCALE, createDifferences, differenceAt } from '../domain/differencesPuzzle';
import { newProgress, type Progress } from '../domain/progress';
import type { PuzzleDifficulty } from '../domain/puzzles';
import { createFakeSoundService } from '../infrastructure/audio/fakeSoundService';
import { setSoundService } from '../infrastructure/audio/soundService';
import { ANIMAL_DESIGNS } from '../infrastructure/content/puzzleAnimals';
import { LanguageProvider } from '../infrastructure/i18n';
import { Cardboard } from './Cardboard';
import { DifferencesScreen } from './DifferencesScreen';
import { BADGE, CELL, HUE_MATRIX, RING, differencesCellHeight, differencesCellWidth, differencesInner } from './differencesGeometry';
import { MiniTile } from './miniTiles';
import { HINT_RING } from './puzzleLayout';
import { ShakeView } from './ShakeView';

// Skia e il disegno dei cartoni non girano nei test: si controlla cosa ricevono
jest.mock('./miniTiles', () => {
  const React = require('react'); // eslint-disable-line @typescript-eslint/no-require-imports
  const { View } = require('react-native'); // eslint-disable-line @typescript-eslint/no-require-imports
  return { MiniTile: jest.fn(({ testID }: { testID?: string }) => React.createElement(View, { testID })) };
});
type MiniArgs = { slot: number; width: number; height: number; flat?: boolean; colorMatrix?: readonly number[]; testID?: string };
const miniMock = MiniTile as unknown as jest.Mock<unknown, [MiniArgs]>;
jest.mock('./Cardboard', () => {
  const React = require('react'); // eslint-disable-line @typescript-eslint/no-require-imports
  const { View } = require('react-native'); // eslint-disable-line @typescript-eslint/no-require-imports
  return { Cardboard: jest.fn(({ children }: { children?: unknown }) => React.createElement(View, null, children)) };
});
type CardboardArgs = { width: number; height: number; radius: number; shadow?: number; from?: string; to?: string };
const cardboardMock = Cardboard as unknown as jest.Mock<unknown, [CardboardArgs]>;
// La scossa usa Reanimated, che i test non caricano: si controlla la chiave che riceve ogni animale
jest.mock('./ShakeView', () => ({ ShakeView: jest.fn(({ children }: { children: unknown }) => children) }));
const shakeMock = ShakeView as unknown as jest.Mock<unknown, [{ shakeKey: number }]>;
jest.mock('./svgs', () => ({ useTileSvgs: () => [] }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

jest.setTimeout(30_000);

const SEED = 3;
const startOf = (difficulty: PuzzleDifficulty) => createDifferences(difficulty, ANIMAL_DESIGNS, SEED);
const easy = startOf('easy');
const equalCells = (s: ReturnType<typeof startOf>) => s.base.map((_, k) => k).filter((k) => !differenceAt(s, k));
const cell = (k: number) => `differences-cell-${k}`;
const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const wait = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });
const info = () => screen.getByTestId('differences-found').props.children;
const styleOf = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style) as Record<string, unknown>;
const ringColor = (k: number) => (screen.queryByTestId(`differences-ring-${k}`) ? styleOf(`differences-ring-${k}`).borderColor : null);
const hintedCells = () => screen.queryAllByTestId(/^differences-hint-\d+$/).map((n) => Number(n.props.testID.split('-')[2]));
const shakeKeys = (count: number) => shakeMock.mock.calls.slice(-count).map((c) => c[0].shakeKey);
/** I parametri con cui è stata disegnata l'ultima volta la miniatura con quel `testID`. */
const miniFor = (testID: string) => [...miniMock.mock.calls].reverse().find((c) => c[0].testID === testID)?.[0];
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
  shakeMock.mockClear();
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
      <DifferencesScreen difficulty={difficulty} store={store} progress={progress} onProgress={onProgress} onExit={onExit} seed={SEED} />
    </LanguageProvider>,
  );
  await screen.findByTestId(cell(0));
  return { store, onProgress, onExit };
}

/** Trova tutte le differenze della partita, nell'ordine dato (di solito quello dell'originale). */
async function findAll(game = easy) {
  for (const d of game.differences) await press(cell(d.cell));
}

describe('avvio', () => {
  test('toglie 1 ✨ e scrive subito, parte da «Trovate: 0/3» con tre aiuti', async () => {
    const { store, onProgress } = await setup(3);
    expect(screen.getByTestId('differences-coins').props.children).toBe('✨ 2');
    expect((await saved(store)).coins).toBe(2);
    expect(onProgress).toHaveBeenCalledWith(expect.objectContaining({ coins: 2 }));
    expect(info()).toBe('Trovate: 0/3');
    expect(screen.getByTestId('differences-hint').props.accessibilityLabel).toBe('Aiuto (3)');
    expect(screen.getByText('Tocca la differenza nel disegno in basso')).toBeTruthy();
    expect(screen.getByText('▼')).toBeTruthy();
  });

  test('senza ✨ compare l\'avviso e niente griglie', async () => {
    const progress: Progress = { ...newProgress(), coins: 0 };
    const store = createMemorySaveStore({ progress: serializeProgress(progress) });
    await render(
      <LanguageProvider initial="it">
        <DifferencesScreen difficulty="easy" store={store} progress={progress} onProgress={jest.fn()} onExit={jest.fn()} seed={SEED} />
      </LanguageProvider>,
    );
    expect(await screen.findByTestId('differences-notice')).toBeTruthy();
    expect(screen.queryByTestId(cell(0))).toBeNull();
  });

  test.each([['easy', 6, 3], ['medium', 9, 4], ['hard', 12, 5]] as const)('%s: due griglie di %i animali e %i differenze da trovare', async (difficulty, cells, found) => {
    await setup(3, difficulty);
    expect(screen.getAllByTestId(/^differences-cell-\d+$/)).toHaveLength(cells);
    expect(screen.getAllByTestId(/^differences-ref-\d+$/)).toHaveLength(cells);
    expect(info()).toBe(`Trovate: 0/${found}`);
    expect(DIFFERENCES_CONFIG[difficulty].differences).toBe(found);
  });
});

describe('aspetto', () => {
  test('ogni animale è un cartone con le misure dell\'originale, in entrambe le griglie', async () => {
    await setup(3);
    const w = differencesCellWidth(3, 2, 750, 1334);
    // la schermata si disegna due volte (all'avvio e a partita iniziata): conta l'ultima
    const calls = cardboardMock.mock.calls.slice(-12).map((c) => c[0]);
    for (const c of calls) expect(c).toMatchObject({ width: w, height: differencesCellHeight(w), radius: CELL.radius, shadow: CELL.shadow });
  });

  test('il disegno riempie la casella tolto il margine di 3, in miniatura piatta', async () => {
    await setup(3);
    const inner = differencesInner(differencesCellWidth(3, 2, 750, 1334));
    expect(miniFor('differences-ref-0')).toMatchObject({ flat: true, width: inner.width, height: inner.height });
    expect(miniFor('differences-animal-0')).toMatchObject({ flat: true, width: inner.width, height: inner.height });
  });

  test('la prima griglia mostra gli animali di base e non si tocca', async () => {
    await setup(3);
    easy.base.forEach((design, k) => expect(miniFor(`differences-ref-${k}`)!.slot).toBe(design));
    await press(cell(0));
    expect(screen.getAllByTestId(/^differences-ref-\d+$/)).toHaveLength(6);
  });

  test('nella seconda griglia le differenze sono quelle di `swap`, `hue`, `badge`, `small` e `gone`', async () => {
    const hard = startOf('hard');
    await setup(3, 'hard');
    expect(new Set(hard.differences.map((d) => d.kind))).toEqual(new Set(['swap', 'hue', 'badge', 'small', 'gone']));
    hard.base.forEach((design, k) => {
      const d = differenceAt(hard, k);
      const mini = miniFor(`differences-animal-${k}`);
      const scale = styleOf(`differences-scale-${k}`).transform;
      if (d?.kind === 'gone') expect(mini).toBeUndefined();
      else expect(mini!.slot).toBe(d?.kind === 'swap' ? d.design : design);
      expect(mini?.colorMatrix).toEqual(d?.kind === 'hue' ? HUE_MATRIX : undefined);
      expect(scale).toEqual(d?.kind === 'small' ? [{ scale: SMALL_SCALE }] : undefined);
      if (d?.kind === 'badge') expect(screen.getByTestId(`differences-badge-${k}`).props.children).toBe(d.badge);
      else expect(screen.queryByTestId(`differences-badge-${k}`)).toBeNull();
    });
  });

  test('l\'oggetto in più sta in alto a destra, a 2 dal bordo, grande 22', async () => {
    const hard = startOf('hard');
    await setup(3, 'hard');
    const badge = hard.differences.find((d) => d.kind === 'badge')!;
    expect(styleOf(`differences-badge-${badge.cell}`)).toMatchObject({ position: 'absolute', right: BADGE.right, top: BADGE.top, fontSize: BADGE.size });
  });
});

describe('tocchi', () => {
  test('una differenza trovata ha l\'anello verde di 4, conta in «Trovate» e fa «match_1» con la vibrazione leggera', async () => {
    await setup(3);
    const { cell: k } = easy.differences[0];
    await press(cell(k));
    expect(info()).toBe('Trovate: 1/3');
    expect(styleOf(`differences-ring-${k}`)).toMatchObject({ borderColor: RING.ok, borderWidth: RING.width, borderRadius: CELL.radius });
    expect(sound.played).toEqual(['start', 'match_1']);
    expect(sound.matches).toEqual([1]);
    expect(sound.haptics).toEqual(['light']);
  });

  test('un animale uguale diventa rosso per 450 ms, scuote e suona «blocked»', async () => {
    await setup(3);
    const k = equalCells(easy)[0];
    await press(cell(k));
    expect(ringColor(k)).toBe(RING.bad);
    expect(info()).toBe('Trovate: 0/3');
    expect(sound.played).toEqual(['start', 'blocked']);
    expect(sound.haptics).toEqual(['warning']);
    await wait(DIFFERENCES_ERROR_MS - 1);
    expect(ringColor(k)).toBe(RING.bad);
    await wait(1);
    expect(ringColor(k)).toBeNull();
  });

  test('ogni tocco su un animale uguale scuote ancora, anche se è già rosso', async () => {
    await setup(3);
    const [a, b] = equalCells(easy);
    expect(shakeKeys(6)).toEqual([0, 0, 0, 0, 0, 0]);
    await press(cell(a));
    await press(cell(a));
    await press(cell(b));
    const keys = shakeKeys(6);
    expect([keys[a], keys[b]]).toEqual([2, 1]);
    expect(sound.played).toEqual(['start', 'blocked', 'blocked', 'blocked']);
  });

  test('toccare ancora lo stesso animale rimette i 450 ms', async () => {
    await setup(3);
    const k = equalCells(easy)[0];
    await press(cell(k));
    await wait(200);
    await press(cell(k));
    await wait(DIFFERENCES_ERROR_MS - 150);
    expect(ringColor(k)).toBe(RING.bad);
    await wait(150);
    expect(ringColor(k)).toBeNull();
  });

  test('due animali sbagliati lampeggiano ognuno per i suoi 450 ms', async () => {
    await setup(3);
    const [a, b] = equalCells(easy);
    await press(cell(a));
    await wait(200);
    await press(cell(b));
    await wait(DIFFERENCES_ERROR_MS - 200);
    expect([ringColor(a), ringColor(b)]).toEqual([null, RING.bad]);
    await wait(200);
    expect(ringColor(b)).toBeNull();
  });

  test('una differenza già trovata non fa niente e non suona', async () => {
    await setup(3);
    const { cell: k } = easy.differences[0];
    await press(cell(k));
    const before = [...sound.played];
    await press(cell(k));
    expect(sound.played).toEqual(before);
    expect(info()).toBe('Trovate: 1/3');
    expect(ringColor(k)).toBe(RING.ok);
  });
});

describe('vittoria', () => {
  async function finish() {
    await wait(DIFFERENCES_WIN_DELAY_MS);
    await act(async () => {});
  }

  test('senza errori: 3 stelle, 500 ms dopo l\'ultima differenza, +2 ✨ la prima volta, scritti subito', async () => {
    const { store, onExit } = await setup(3);
    await findAll();
    expect(info()).toBe('Trovate: 3/3');
    expect(screen.queryByTestId('differences-win')).toBeNull();
    await wait(DIFFERENCES_WIN_DELAY_MS - 1);
    expect(screen.queryByTestId('gift-body')).toBeNull();
    await wait(1);
    await act(async () => {});
    expect(screen.getByTestId('gift-body').props.children).toBe('★★★\nPrima vittoria: +2 monete');
    const after = await saved(store);
    expect(after.coins).toBe(4);
    expect(after.puzzles).toEqual({ 'differences:easy': 3 });
    await press('gift-ok');
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  test.each([[1, '★★☆'], [2, '★★☆'], [3, '★☆☆'], [5, '★☆☆']])('%i errori: %s', async (errors, stars) => {
    await setup(3);
    const equal = equalCells(easy);
    for (let n = 0; n < errors; n++) await press(cell(equal[n % equal.length]));
    await findAll();
    await finish();
    expect(screen.getByTestId('gift-body').props.children).toContain(stars);
  });

  test('a partita vinta le caselle non si toccano più e non suonano', async () => {
    await setup(3);
    expect(screen.getByTestId(cell(0)).props.accessibilityState.disabled).toBe(false);
    await findAll();
    expect(screen.getByTestId(cell(0)).props.accessibilityState.disabled).toBe(true);
    const before = [...sound.played];
    await press(cell(equalCells(easy)[0]));
    expect(sound.played).toEqual(before);
    expect(info()).toBe('Trovate: 3/3');
  });
});

describe('aiuto', () => {
  test('fa lampeggiare per 3 s la prima differenza non trovata, con il messaggio, e consuma un aiuto', async () => {
    await setup(3);
    await press('differences-hint');
    expect(hintedCells()).toEqual([easy.differences[0].cell]);
    expect(styleOf(`differences-hint-${easy.differences[0].cell}`)).toMatchObject({ position: 'absolute', top: HINT_RING.inset, left: HINT_RING.inset, right: HINT_RING.inset, bottom: HINT_RING.inset, borderWidth: HINT_RING.width, borderColor: HINT_RING.color });
    expect(screen.getByTestId('differences-note').props.children).toBe('Guarda la casella che lampeggia · con aiuto: massimo 2 ★');
    expect(screen.getByTestId('differences-hint').props.accessibilityLabel).toBe('Aiuto (2)');
    expect(info()).toBe('Trovate: 0/3');
    await wait(DIFFERENCES_HINT_MS - 1);
    expect(hintedCells()).toHaveLength(1);
    await wait(1);
    expect(hintedCells()).toHaveLength(0);
  });

  test('dopo che la prima è trovata, l\'aiuto passa alla seconda', async () => {
    await setup(3);
    await press(cell(easy.differences[0].cell));
    await press('differences-hint');
    expect(hintedCells()).toEqual([easy.differences[1].cell]);
  });

  test('chiedere ancora l\'aiuto rimette i 3 s', async () => {
    await setup(3);
    await press('differences-hint');
    await wait(2000);
    await press('differences-hint');
    await wait(DIFFERENCES_HINT_MS - 1);
    expect(hintedCells()).toHaveLength(1);
    await wait(1);
    expect(hintedCells()).toHaveLength(0);
  });

  test('finiti i tre aiuti: messaggio e «blocked»', async () => {
    await setup(3);
    for (let n = 0; n < 3; n++) await press('differences-hint');
    expect(sound.played).toEqual(['start', 'select', 'select', 'select']);
    await press('differences-hint');
    expect(sound.played.slice(-1)).toEqual(['blocked']);
    expect(screen.getByTestId('differences-note').props.children).toContain('Non ci sono più aiuti');
  });

  test('con un aiuto la vittoria dà al massimo 2 stelle', async () => {
    await setup(3);
    await press('differences-hint');
    await findAll();
    await wait(DIFFERENCES_WIN_DELAY_MS);
    await act(async () => {});
    expect(screen.getByTestId('gift-body').props.children).toContain('★★☆');
  });
});

describe('uscita', () => {
  test('senza tocchi (anche dopo un aiuto) la ✨ torna indietro', async () => {
    const { store, onExit } = await setup(3);
    await press('differences-hint');
    await press('differences-back');
    await act(async () => {});
    expect((await saved(store)).coins).toBe(3);
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  test('dopo un tocco su un animale uguale resta pagata', async () => {
    const { store } = await setup(3);
    await press(cell(equalCells(easy)[0]));
    await press('differences-back');
    await press('differences-leave-confirm');
    await act(async () => {});
    expect((await saved(store)).coins).toBe(2);
  });

  test('dopo una differenza trovata resta pagata', async () => {
    const { store } = await setup(3);
    await press(cell(easy.differences[0].cell));
    await press('differences-back');
    await press('differences-leave-confirm');
    await act(async () => {});
    expect((await saved(store)).coins).toBe(2);
  });
});
