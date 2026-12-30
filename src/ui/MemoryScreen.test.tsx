import { StyleSheet } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { serializeProgress } from '../application/progressCodec';
import { createMemorySaveStore, type SaveStore } from '../application/saveStore';
import { MEMORY_HINT_MS, MEMORY_LAYOUTS, MEMORY_MISMATCH_MS, createMemory, type MemoryState } from '../domain/memoryPuzzle';
import { newProgress, type Progress } from '../domain/progress';
import { createFakeSoundService } from '../infrastructure/audio/fakeSoundService';
import { setSoundService } from '../infrastructure/audio/soundService';
import { ANIMAL_DESIGNS } from '../infrastructure/content/puzzleAnimals';
import { LanguageProvider } from '../infrastructure/i18n';
import { Cardboard } from './Cardboard';
import { MemoryScreen } from './MemoryScreen';
import { MiniTile } from './miniTiles';

// Come in `SelectionBar.test.tsx`: le miniature disegnano con Skia e Reanimated, che i test non caricano
jest.mock('./miniTiles', () => {
  const React = require('react'); // eslint-disable-line @typescript-eslint/no-require-imports
  const { View } = require('react-native'); // eslint-disable-line @typescript-eslint/no-require-imports
  return { MiniTile: jest.fn(({ slot }: { slot: unknown }) => React.createElement(View, { testID: `mini-${String(slot)}` })) };
});
const miniMock = MiniTile as unknown as jest.Mock<unknown, [{ slot: number; width: number; height: number; flat?: boolean }]>;

// Il cartone disegna il gradiente con Skia: si controlla cosa riceve (misure, raggio, ombra, colori e stile di ogni carta)
jest.mock('./Cardboard', () => {
  const React = require('react'); // eslint-disable-line @typescript-eslint/no-require-imports
  const { View } = require('react-native'); // eslint-disable-line @typescript-eslint/no-require-imports
  return { Cardboard: jest.fn(({ children, style }: { children?: unknown; style?: unknown }) => React.createElement(View, { style }, children)) };
});
type CardboardArgs = { width: number; height: number; radius: number; shadow?: number; from?: string; to?: string; style?: unknown };
const cardboardMock = Cardboard as unknown as jest.Mock<unknown, [CardboardArgs]>;

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.setTimeout(20_000);

const SEED = 3;
const board: MemoryState = createMemory('easy', ANIMAL_DESIGNS, SEED);

/** Le due posizioni di ogni disegno (la partita del test è quella del seme). */
function pairs(): [number, number][] {
  const first = new Map<number, number>();
  const out: [number, number][] = [];
  board.cards.forEach((design, i) => {
    const other = first.get(design);
    if (other === undefined) first.set(design, i);
    else out.push([other, i]);
  });
  return out;
}
/** Due carte con disegni diversi. */
const differentPair = (): [number, number] => [0, board.cards.findIndex((design) => design !== board.cards[0])];

const saved = async (store: SaveStore): Promise<Progress> => {
  const loaded = await store.loadProgress();
  if (!loaded.ok) throw new Error('progressi illeggibili');
  return loaded.value;
};
const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const card = (i: number) => `memory-card-${i}`;
const isUp = (i: number) => screen.getByTestId(card(i)).props.accessibilityState.selected === true;
const wait = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });

async function setup(coins = 3, extra: Partial<Progress> = {}, wrap: (store: SaveStore) => SaveStore = (s) => s) {
  const progress: Progress = { ...newProgress(), coins, ...extra };
  const store = wrap(createMemorySaveStore({ progress: serializeProgress(progress) }));
  const onProgress = jest.fn();
  const onExit = jest.fn();
  await render(
    <LanguageProvider initial="it">
      <MemoryScreen difficulty="easy" store={store} progress={progress} onProgress={onProgress} onExit={onExit} seed={SEED} />
    </LanguageProvider>,
  );
  return { store, onProgress, onExit };
}

async function playAll() {
  for (const [a, b] of pairs()) {
    await press(card(a));
    await press(card(b));
  }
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
  test('toglie 1 ✨, la scrive subito e mostra la griglia 3×4', async () => {
    const { store, onProgress } = await setup(3);
    expect(await screen.findByTestId(card(11))).toBeTruthy();
    expect(screen.queryByTestId(card(12))).toBeNull();
    expect(screen.getByTestId('memory-coins').props.children).toBe('✨ 2');
    expect((await saved(store)).coins).toBe(2);
    expect(onProgress).toHaveBeenCalledWith(expect.objectContaining({ coins: 2 }));
    expect(screen.getByTestId('memory-attempts').props.children).toBe('Tentativi: 0');
  });

  test('senza ✨ mostra l\'avviso, non mostra le carte e non scrive', async () => {
    const { store, onExit } = await setup(0);
    expect(await screen.findByTestId('memory-notice')).toBeTruthy();
    expect(screen.getByTestId('memory-notice').props.children).toContain('Monete insufficienti');
    expect(screen.queryByTestId(card(0))).toBeNull();
    expect((await saved(store)).coins).toBe(0);
    await press('memory-notice-exit');
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  test('se la scrittura fallisce non parte', async () => {
    const failing = (store: SaveStore): SaveStore => ({ ...store, saveProgress: async () => ({ ok: false, error: { kind: 'storage-failed', message: 'disco pieno' } }) });
    await setup(3, {}, failing);
    expect(await screen.findByTestId('memory-notice')).toBeTruthy();
    expect(screen.queryByTestId(card(0))).toBeNull();
  });
});

describe('partita', () => {
  test('due carte uguali restano girate e contano un tentativo', async () => {
    await setup();
    await screen.findByTestId(card(0));
    const [a, b] = pairs()[0];
    await press(card(a));
    expect(isUp(a)).toBe(true);
    await press(card(b));
    expect([isUp(a), isUp(b)]).toEqual([true, true]);
    expect(screen.getByTestId('memory-attempts').props.children).toBe('Tentativi: 1');
  });

  test('due carte diverse si rigirano dopo 0,8 s e nel frattempo le altre non si girano', async () => {
    await setup();
    await screen.findByTestId(card(0));
    const [a, b] = differentPair();
    await press(card(a));
    await press(card(b));
    expect([isUp(a), isUp(b)]).toEqual([true, true]);
    const other = [...board.cards.keys()].find((i) => i !== a && i !== b)!;
    await press(card(other));
    expect(isUp(other)).toBe(false);
    await wait(799);
    expect(isUp(a)).toBe(true);
    await wait(1);
    expect([isUp(a), isUp(b)]).toEqual([false, false]);
  });
});

describe('vittoria', () => {
  test('senza errori: 3 stelle, +2 ✨ della prima volta, scritti subito', async () => {
    const { store, onExit } = await setup(3);
    await screen.findByTestId(card(0));
    await playAll();
    expect(screen.queryByTestId('memory-win')).toBeNull();
    await wait(699);
    expect(screen.queryByTestId('memory-win')).toBeNull();
    await wait(1);
    await act(async () => {}); // il tempo di scrivere i progressi
    expect(screen.getByTestId('memory-win')).toBeTruthy();
    expect(screen.getByTestId('gift-title').props.children).toBe('Bravo!');
    expect(screen.getByTestId('gift-body').props.children).toBe('★★★\nPrima vittoria: +2 monete');
    const after = await saved(store);
    expect(after.coins).toBe(4);
    expect(after.puzzles).toEqual({ 'memory:easy': 3 });
    await press('gift-ok');
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  test('rigiocando non ci sono altre ✨', async () => {
    const { store } = await setup(3, { puzzles: { 'memory:easy': 3 } });
    await screen.findByTestId(card(0));
    await playAll();
    await wait(700);
    expect(await screen.findByTestId('memory-win')).toBeTruthy();
    expect(screen.getByTestId('gift-body').props.children).toBe('★★★\nAncora bravo!');
    expect((await saved(store)).coins).toBe(2);
  });

  test('con tentativi sbagliati le stelle scendono: 6 coppie e 7 errori sono 1 stella', async () => {
    await setup(3);
    await screen.findByTestId(card(0));
    const [a, b] = differentPair();
    for (let i = 0; i < 7; i++) {
      await press(card(a));
      await press(card(b));
      await wait(800);
    }
    await playAll();
    await wait(700);
    expect(await screen.findByTestId('memory-win')).toBeTruthy();
    expect(screen.getByTestId('gift-body').props.children).toBe('★☆☆\nPrima vittoria: +2 monete');
  });
});

describe('aiuto', () => {
  test('mostra tutte le carte per 1,5 s e dice che le stelle arrivano a 2', async () => {
    await setup(3);
    await screen.findByTestId(card(0));
    expect(screen.getByTestId('memory-hint').props.accessibilityLabel).toBe('Aiuto (3)');
    await press('memory-hint');
    expect([...board.cards.keys()].every(isUp)).toBe(true);
    expect(screen.getByTestId('memory-note').props.children).toBe('Guarda bene le carte! · con aiuto: massimo 2 ★');
    expect(screen.getByTestId('memory-hint').props.accessibilityLabel).toBe('Aiuto (2)');
    await wait(1499);
    expect(isUp(0)).toBe(true);
    await wait(1);
    expect([...board.cards.keys()].some(isUp)).toBe(false);
  });

  test('con un aiuto usato la vittoria dà al massimo 2 stelle', async () => {
    await setup(3);
    await screen.findByTestId(card(0));
    await press('memory-hint');
    await wait(1500);
    await playAll();
    await wait(700);
    expect(await screen.findByTestId('memory-win')).toBeTruthy();
    expect(screen.getByTestId('gift-body').props.children).toBe('★★☆\nPrima vittoria: +2 monete');
  });

  test('dopo tre aiuti non ce ne sono più', async () => {
    await setup(3);
    await screen.findByTestId(card(0));
    for (let i = 0; i < 3; i++) {
      await press('memory-hint');
      await wait(1500);
    }
    expect(screen.getByTestId('memory-hint').props.accessibilityLabel).toBe('Aiuto (0)');
    await press('memory-hint');
    expect(screen.getByTestId('memory-note').props.children).toContain('Non ci sono più aiuti per questo rompicapo');
  });
});

// Le misure del cartone, lette dal CSS dell'originale (`.mcard`)
const fs: { readFileSync(file: string, encoding: string): string } = jest.requireActual('fs');
const html = fs.readFileSync('reference/majoa-originale/Majoa Mahjong.html', 'utf8');
const rule = (selector: string) => new RegExp(`\\${selector}\\{[^}]*\\}`).exec(html)![0];
const { columns, rows } = MEMORY_LAYOUTS.easy;
const cardW = Math.floor((750 - 32 - 8 * (columns - 1)) / columns); // la larghezza dello schermo nei test
const cardH = Math.round((cardW * 54) / 42);
/** Il cartone di ogni carta, nell'ultimo disegno. */
const boards = () => cardboardMock.mock.calls.slice(-(columns * rows)).map((call) => call[0]);
const opacityOf = (board: CardboardArgs) => (StyleSheet.flatten(board.style as never) as { opacity?: number } | undefined)?.opacity;
const styleOf = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style) as Record<string, unknown>;

describe('cartone', () => {
  test('il CSS dell\'originale: raggio 12, ombra 4, dorso `#6d5cc9` → `#3e2f8e`, trovata a .45 senza ombra, «?» di 30 al .9, margine del disegno 3', () => {
    const card = rule('.mcard');
    expect(/border-radius:(\d+)px/.exec(card)![1]).toBe('12');
    expect(/box-shadow:0 (\d+)px 0/.exec(card)![1]).toBe('4');
    expect(/linear-gradient\(145deg,(#[0-9a-f]{6}),(#[0-9a-f]{6})\)/.exec(card)!.slice(1)).toEqual(['#6d5cc9', '#3e2f8e']);
    expect(/font-size:(\d+)px/.exec(card)![1]).toBe('30');
    expect(/color:(#[0-9a-f]+)/.exec(card)![1]).toBe('#fff');
    expect(/linear-gradient\(145deg,(#[0-9a-f]{6}),(#[0-9a-f]{6})\)/.exec(rule('.mcard.up'))!.slice(1)).toEqual(['#fffdf3', '#eadcb4']);
    expect(rule('.mcard.ok')).toContain('opacity:.45');
    expect(rule('.mcard.ok')).toContain('box-shadow:none');
    expect(rule('.mcard .q')).toContain('opacity:.9');
    expect(/padding:(\d+)px/.exec(rule('.mcard svg'))![1]).toBe('3');
  });

  test('a carte coperte ognuna sta su un cartone viola di raggio 12 e ombra 4, della misura di sempre', async () => {
    await setup(3);
    await screen.findByTestId(card(0));
    const all = boards();
    expect(all).toHaveLength(12);
    for (const board of all) expect(board).toMatchObject({ width: cardW, height: cardH, radius: 12, shadow: 4, from: '#6d5cc9', to: '#3e2f8e' });
    expect(all.every((b) => opacityOf(b) === undefined)).toBe(true);
  });

  test('girata, la carta passa al cartone crema (i colori di sempre) e le altre restano viola', async () => {
    await setup(3);
    await screen.findByTestId(card(0));
    await press(card(5));
    const all = boards();
    expect(all[5]).toMatchObject({ radius: 12, shadow: 4 });
    expect(all[5].from).toBeUndefined();
    expect(all[5].to).toBeUndefined();
    all.forEach((board, i) => {
      if (i !== 5) expect(board).toMatchObject({ from: '#6d5cc9', to: '#3e2f8e' });
    });
  });

  test('una coppia trovata resta crema, con opacità .45 e senza ombra; le altre non cambiano', async () => {
    await setup(3);
    await screen.findByTestId(card(0));
    const [a, b] = pairs()[0];
    await press(card(a));
    await press(card(b));
    const all = boards();
    for (const i of [a, b]) {
      expect(all[i]).toMatchObject({ shadow: 0 });
      expect(all[i].from).toBeUndefined();
      expect(opacityOf(all[i])).toBe(0.45);
    }
    all.forEach((board, i) => {
      if (i !== a && i !== b) expect(board).toMatchObject({ shadow: 4, from: '#6d5cc9' });
      if (i !== a && i !== b) expect(opacityOf(board)).toBeUndefined();
    });
  });

  test('due carte diverse si rigirano e tornano al dorso viola', async () => {
    await setup(3);
    await screen.findByTestId(card(0));
    const [a, b] = differentPair();
    await press(card(a));
    await press(card(b));
    expect(boards()[a].from).toBeUndefined();
    await wait(MEMORY_MISMATCH_MS);
    expect(boards()[a]).toMatchObject({ from: '#6d5cc9', to: '#3e2f8e', shadow: 4 });
    expect(boards()[b]).toMatchObject({ from: '#6d5cc9', to: '#3e2f8e', shadow: 4 });
  });

  test('la carta non ha più il fondo suo: ha il cartone dietro, e il bordo è esplicito a 0', async () => {
    await setup(3);
    await screen.findByTestId(card(0));
    expect(styleOf(card(0))).toMatchObject({ width: cardW, height: cardH, borderRadius: 12, borderWidth: 0, overflow: 'hidden' });
    expect(styleOf(card(0))).not.toHaveProperty('backgroundColor');
    await press(card(0));
    expect(styleOf(card(0))).toMatchObject({ borderWidth: 0 });
    expect(styleOf(card(0))).not.toHaveProperty('backgroundColor');
  });

  test('il «?» del dorso è bianco, di 30 e all\'opacità .9', async () => {
    await setup(3);
    await screen.findByTestId(card(0));
    expect(StyleSheet.flatten(screen.getAllByText('?')[0].props.style)).toMatchObject({ color: '#ffffff', fontSize: 30, opacity: 0.9 });
  });

  test('il disegno sulla faccia è una miniatura piatta con 3 di margine per lato', async () => {
    await setup(3);
    await screen.findByTestId(card(0));
    await press(card(0));
    const props = miniMock.mock.calls.slice(-1)[0][0];
    expect(props).toMatchObject({ slot: board.cards[0], width: cardW - 6, height: cardH - 6, flat: true });
  });
});

describe('suoni e vibrazioni', () => {
  test('all\'avvio suona «start» una volta sola e non vibra', async () => {
    await setup(3);
    await screen.findByTestId(card(0));
    expect(sound.played).toEqual(['start']);
    expect(sound.haptics).toEqual([]);
  });

  test('senza ✨ la partita non parte e non suona', async () => {
    await setup(0);
    await screen.findByTestId('memory-notice');
    expect(sound.played).toEqual([]);
  });

  test('la prima carta girata fa «select» con la vibrazione leggera', async () => {
    await setup(3);
    await screen.findByTestId(card(0));
    await press(card(0));
    expect(sound.played).toEqual(['start', 'select']);
    expect(sound.haptics).toEqual(['light']);
  });

  test('la seconda carta uguale fa «select» e «match_1», con una vibrazione sola per l\'esito', async () => {
    await setup(3);
    await screen.findByTestId(card(0));
    const [a, b] = pairs()[0];
    await press(card(a));
    await press(card(b));
    expect(sound.played).toEqual(['start', 'select', 'select', 'match_1']);
    expect(sound.matches).toEqual([1]);
    expect(sound.haptics).toEqual(['light', 'light']);
  });

  test('la seconda carta diversa fa «select» e «blocked», con la vibrazione di avvertimento', async () => {
    await setup(3);
    await screen.findByTestId(card(0));
    const [a, b] = differentPair();
    await press(card(a));
    await press(card(b));
    expect(sound.played).toEqual(['start', 'select', 'select', 'blocked']);
    expect(sound.haptics).toEqual(['light', 'warning']);
  });

  test('una carta che non si può girare non suona: già girata, durante l\'attesa, già trovata', async () => {
    await setup(3);
    await screen.findByTestId(card(0));
    const [a, b] = differentPair();
    await press(card(a));
    await press(card(a));
    expect(sound.played).toEqual(['start', 'select']);
    await press(card(b));
    const before = [...sound.played];
    const other = [...board.cards.keys()].find((i) => i !== a && i !== b)!;
    await press(card(other));
    expect(sound.played).toEqual(before);
    await wait(MEMORY_MISMATCH_MS);
    const [c, d] = pairs()[0];
    await press(card(c));
    await press(card(d));
    const afterMatch = [...sound.played];
    await press(card(c));
    expect(sound.played).toEqual(afterMatch);
  });

  test('l\'Aiuto dato fa «select» con la vibrazione leggera; durante la sua attesa un altro non suona', async () => {
    await setup(3);
    await screen.findByTestId(card(0));
    await press('memory-hint');
    expect(sound.played).toEqual(['start', 'select']);
    expect(sound.haptics).toEqual(['light']);
    await press('memory-hint');
    expect(sound.played).toEqual(['start', 'select']);
  });

  test('finiti gli aiuti: «blocked» con la vibrazione di avvertimento e il messaggio', async () => {
    await setup(3);
    await screen.findByTestId(card(0));
    for (let n = 0; n < 3; n++) {
      await press('memory-hint');
      await wait(MEMORY_HINT_MS);
    }
    expect(sound.played).toEqual(['start', 'select', 'select', 'select']);
    await press('memory-hint');
    expect(sound.played).toEqual(['start', 'select', 'select', 'select', 'blocked']);
    expect(sound.haptics).toEqual(['light', 'light', 'light', 'warning']);
    expect(screen.getByTestId('memory-note').props.children).toContain('Non ci sono più aiuti per questo rompicapo');
  });
});

describe('uscita', () => {
  test('senza tentativi la ✨ torna indietro', async () => {
    const { store, onExit, onProgress } = await setup(3);
    await screen.findByTestId(card(0));
    await press(card(0));
    await press('memory-back');
    await act(async () => {});
    expect((await saved(store)).coins).toBe(3);
    expect(onProgress).toHaveBeenLastCalledWith(expect.objectContaining({ coins: 3 }));
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  test('dopo un tentativo la ✨ resta pagata', async () => {
    const { store, onExit } = await setup(3);
    await screen.findByTestId(card(0));
    const [a, b] = pairs()[0];
    await press(card(a));
    await press(card(b));
    await press('memory-back');
    await press('memory-leave-confirm');
    await act(async () => {});
    expect((await saved(store)).coins).toBe(2);
    expect(onExit).toHaveBeenCalledTimes(1);
  });
});
