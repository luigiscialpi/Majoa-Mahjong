import { StyleSheet } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { serializeProgress } from '../application/progressCodec';
import { createMemorySaveStore, type SaveStore } from '../application/saveStore';
import { JAR_CAPACITY, JARS_CONFIG, JARS_ERROR_MS, JARS_HINT_MS, JARS_PICK_MS, JARS_WIN_DELAY_MS, createJars, hintJars, isJarsWon, jarsStars, solveJars, tapJar, type JarTap, type JarsState } from '../domain/jarsPuzzle';
import { newProgress, type Progress } from '../domain/progress';
import { PUZZLE_HINTS, type PuzzleDifficulty } from '../domain/puzzles';
import { createFakeSoundService } from '../infrastructure/audio/fakeSoundService';
import { setSoundService } from '../infrastructure/audio/soundService';
import { ANIMAL_DESIGNS } from '../infrastructure/content/puzzleAnimals';
import { LanguageProvider } from '../infrastructure/i18n';
import { BALL, BALL_WIDTH, HINT_RING_OUTSET, JAR, JAR_COLORS } from './jarsGeometry';
import { JarsScreen } from './JarsScreen';
import { MiniTile } from './miniTiles';
import { HINT_RING } from './puzzleLayout';

// Skia e il disegno dei cartoni non girano nei test: si controlla cosa ricevono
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
  return { Cardboard: ({ children }: { children?: unknown }) => React.createElement(View, null, children) };
});
jest.mock('./cardboardImage', () => ({ useCardboardUri: () => null }));
jest.mock('./svgs', () => ({ useTileSvgs: () => [] }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
// Dell'aiuto si prova anche il caso «da qui non trovo soluzioni», che con partite vere non si presenta: la funzione è quella vera salvo dove si dice
jest.mock('../domain/jarsPuzzle', () => {
  const actual = jest.requireActual('../domain/jarsPuzzle');
  return { ...actual, hintJars: jest.fn(actual.hintJars) };
});
const hintMock = hintJars as unknown as jest.Mock;

jest.setTimeout(30_000);

const jarId = (k: number) => `jars-jar-${k}`;
const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const wait = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });
const info = () => screen.getByTestId('jars-moves').props.children;
const note = () => screen.queryByTestId('jars-note')?.props.children ?? null;
const styleOf = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style) as Record<string, unknown>;
const hintedJars = () => screen.queryAllByTestId(/^jars-hint-\d+$/).map((n) => Number(n.props.testID.split('-')[2]));
const saved = async (store: SaveStore): Promise<Progress> => {
  const loaded = await store.loadProgress();
  if (!loaded.ok) throw new Error('progressi illeggibili');
  return loaded.value;
};
/** I `slot` delle miniature disegnate nel barattolo `k`, dal basso, nell'ultimo disegno. */
const balls = (k: number) =>
  screen
    .queryAllByTestId(new RegExp(`^jars-ball-${k}-\\d+$`))
    .map((n) => [...miniMock.mock.calls].reverse().find((c) => c[0].testID === n.props.testID)![0].slot);

/** Una partita e due barattoli che con quella mossa danno l'esito voluto; i semi si cercano, perché non tutte le partite li hanno. */
function findCase(outcome: JarTap, difficulty: PuzzleDifficulty = 'easy') {
  for (let seed = 1; seed <= 400; seed++) {
    const game = createJars(difficulty, ANIMAL_DESIGNS, seed);
    for (let a = 0; a < game.jars.length; a++) {
      if (!game.jars[a].length) continue;
      for (let b = 0; b < game.jars.length; b++) {
        if (a !== b && tapJar(tapJar(game, a).state, b).outcome === outcome) return { seed, a, b, game };
      }
    }
  }
  throw new Error(`nessuna partita ha un tocco «${outcome}»`);
}
const designsOf = (game: JarsState, k: number) => game.jars[k].map((kind) => game.designs[kind]);

let sound = createFakeSoundService();
beforeEach(() => {
  jest.useFakeTimers();
  sound = createFakeSoundService();
  setSoundService(sound.service);
  miniMock.mockClear();
  hintMock.mockClear();
});
afterEach(() => {
  setSoundService(null);
  jest.useRealTimers();
});

async function setup(seed = 1, difficulty: PuzzleDifficulty = 'easy', coins = 3) {
  const progress: Progress = { ...newProgress(), coins };
  const store = createMemorySaveStore({ progress: serializeProgress(progress) });
  const onProgress = jest.fn();
  const onExit = jest.fn();
  await render(
    <LanguageProvider initial="it">
      <JarsScreen difficulty={difficulty} store={store} progress={progress} onProgress={onProgress} onExit={onExit} seed={seed} />
    </LanguageProvider>,
  );
  await screen.findByTestId(jarId(0));
  return { store, onProgress, onExit, game: createJars(difficulty, ANIMAL_DESIGNS, seed) };
}

/** Gioca la soluzione dell'aiuto fino alla fine: ogni mossa è un tocco sul barattolo di partenza e uno su quello d'arrivo. */
async function solve(game: JarsState) {
  let state = game;
  while (!isJarsWon(state)) {
    const move = solveJars(state.jars);
    if (!move || move.length !== 2) throw new Error('nessuna soluzione');
    await press(jarId(move[0]));
    await press(jarId(move[1]));
    state = tapJar(tapJar(state, move[0]).state, move[1]).state;
  }
  return state;
}

describe('avvio', () => {
  test('toglie 1 ✨ e scrive subito, parte da «Mosse: 0» con tre aiuti e «Annulla»', async () => {
    const { store, onProgress } = await setup();
    expect(screen.getByTestId('jars-coins').props.children).toBe('✨ 2');
    expect((await saved(store)).coins).toBe(2);
    expect(onProgress).toHaveBeenCalledWith(expect.objectContaining({ coins: 2 }));
    expect(info()).toBe('Mosse: 0');
    expect(screen.getByTestId('jars-hint').props.accessibilityLabel).toBe('Aiuto (3)');
    expect(screen.getByTestId('jars-undo').props.accessibilityLabel).toBe('Annulla');
    expect(screen.getByText('↩️ Annulla')).toBeTruthy();
    expect(note()).toBeNull();
  });

  test('senza ✨ compare l\'avviso e niente barattoli', async () => {
    const progress: Progress = { ...newProgress(), coins: 0 };
    const store = createMemorySaveStore({ progress: serializeProgress(progress) });
    await render(
      <LanguageProvider initial="it">
        <JarsScreen difficulty="easy" store={store} progress={progress} onProgress={jest.fn()} onExit={jest.fn()} seed={1} />
      </LanguageProvider>,
    );
    expect(await screen.findByTestId('jars-notice')).toBeTruthy();
    expect(screen.queryByTestId(jarId(0))).toBeNull();
  });

  test.each([['easy', 6], ['medium', 7], ['hard', 9]] as const)('%s: %i barattoli, con gli animali dal basso', async (difficulty, count) => {
    const { game } = await setup(2, difficulty);
    expect(screen.getAllByTestId(/^jars-jar-\d+$/)).toHaveLength(count);
    expect(count).toBe(JARS_CONFIG[difficulty].kinds + 2);
    game.jars.forEach((_, k) => expect(balls(k)).toEqual(designsOf(game, k)));
  });
});

describe('aspetto', () => {
  test('ogni barattolo è 58 × 184, a colonna rovesciata, con margine 4, bordo 3 e gli angoli 12 sopra e 22 sotto', async () => {
    await setup();
    expect(styleOf(jarId(0))).toMatchObject({
      width: JAR.width,
      height: JAR.height,
      flexDirection: 'column-reverse',
      padding: JAR.pad,
      gap: JAR.gap,
      borderWidth: JAR.border,
      borderColor: JAR_COLORS.border,
      backgroundColor: JAR_COLORS.fill,
      borderTopLeftRadius: JAR.topRadius,
      borderTopRightRadius: JAR.topRadius,
      borderBottomLeftRadius: JAR.bottomRadius,
      borderBottomRightRadius: JAR.bottomRadius,
    });
  });

  test('ogni animale è una miniatura piatta larga 44 e alta 31', async () => {
    await setup();
    const call = miniMock.mock.calls.find((c) => c[0].testID === 'jars-ball-0-0')![0];
    expect(call).toMatchObject({ flat: true, width: BALL_WIDTH, height: BALL.height });
  });
});

describe('scegliere e spostare', () => {
  test('il primo tocco alza il barattolo (bordo giallo e su di 10), suona «select» e dice cosa fare per 2,2 s', async () => {
    const { game } = await setup();
    const a = game.jars.findIndex((j) => j.length > 0);
    await press(jarId(a));
    expect(styleOf(jarId(a)).borderColor).toBe(JAR_COLORS.selected);
    expect(screen.getByTestId(jarId(a)).props.accessibilityState.selected).toBe(true);
    expect(sound.played).toEqual(['start', 'select']);
    expect(sound.haptics).toEqual(['light']);
    expect(note()).toBe('Ora tocca il barattolo dove mettere l\'animale in cima');
    await wait(JARS_PICK_MS - 1);
    expect(note()).not.toBeNull();
    await wait(1);
    expect(note()).toBeNull();
  });

  test('il barattolo scelto sale di 10', async () => {
    const { game } = await setup();
    const a = game.jars.findIndex((j) => j.length > 0);
    await press(jarId(a));
    expect(styleOf(`jars-slot-${a}`).transform).toEqual([{ translateY: -JAR.lift }]);
    expect(styleOf(`jars-slot-${a === 0 ? 1 : 0}`).transform).toBeUndefined();
  });

  test('un barattolo vuoto non si sceglie: messaggio per 2,2 s e nessun suono', async () => {
    const { game } = await setup();
    const empty = game.jars.findIndex((j) => j.length === 0);
    await press(jarId(empty));
    expect(note()).toBe('Questo barattolo è vuoto: tocca prima un barattolo con degli animali');
    expect(sound.played).toEqual(['start']);
    expect(styleOf(jarId(empty)).borderColor).toBe(JAR_COLORS.border);
    await wait(JARS_PICK_MS);
    expect(note()).toBeNull();
  });

  test('toccare ancora lo stesso barattolo lo riabbassa senza muovere né suonare', async () => {
    const { game } = await setup();
    const a = game.jars.findIndex((j) => j.length > 0);
    await press(jarId(a));
    await press(jarId(a));
    expect(styleOf(jarId(a)).borderColor).toBe(JAR_COLORS.border);
    expect(sound.played).toEqual(['start', 'select']);
    expect(info()).toBe('Mosse: 0');
  });

  test('una mossa giusta sposta l\'animale in cima, conta una mossa, suona «match_1» e toglie il messaggio', async () => {
    const c = findCase('moved');
    await setup(c.seed);
    await press(jarId(c.a));
    expect(note()).not.toBeNull();
    await press(jarId(c.b));
    const after = tapJar(tapJar(c.game, c.a).state, c.b).state;
    expect(info()).toBe('Mosse: 1');
    expect(balls(c.a)).toEqual(designsOf(after, c.a));
    expect(balls(c.b)).toEqual(designsOf(after, c.b));
    expect(sound.played).toEqual(['start', 'select', 'match_1']);
    expect(sound.matches).toEqual([1]);
    expect(note()).toBeNull();
    expect(styleOf(jarId(c.a)).borderColor).toBe(JAR_COLORS.border);
  });

  test('su un animale diverso: «blocked», messaggio per 2,6 s, nessuna mossa e la scelta finisce', async () => {
    const c = findCase('different');
    await setup(c.seed);
    await press(jarId(c.a));
    await press(jarId(c.b));
    expect(note()).toBe('L\'animale in cima è diverso: scegli un barattolo vuoto o con lo stesso animale');
    expect(sound.played).toEqual(['start', 'select', 'blocked']);
    expect(sound.haptics).toEqual(['light', 'warning']);
    expect(info()).toBe('Mosse: 0');
    expect(styleOf(jarId(c.a)).borderColor).toBe(JAR_COLORS.border);
    await wait(JARS_ERROR_MS - 1);
    expect(note()).not.toBeNull();
    await wait(1);
    expect(note()).toBeNull();
  });

  test('su un barattolo pieno: «blocked», «pieno» per 2,6 s', async () => {
    const c = findCase('full');
    await setup(c.seed);
    expect(c.game.jars[c.b]).toHaveLength(JAR_CAPACITY);
    await press(jarId(c.a));
    await press(jarId(c.b));
    expect(note()).toBe('Questo barattolo è pieno');
    expect(sound.played).toEqual(['start', 'select', 'blocked']);
    expect(info()).toBe('Mosse: 0');
    await wait(JARS_ERROR_MS);
    expect(note()).toBeNull();
  });
});

describe('annulla', () => {
  test('rimette l\'animale, suona «undo» con la vibrazione leggera e le mosse restano com\'erano', async () => {
    const c = findCase('moved');
    await setup(c.seed);
    await press(jarId(c.a));
    await press(jarId(c.b));
    await press('jars-undo');
    expect(balls(c.a)).toEqual(designsOf(c.game, c.a));
    expect(balls(c.b)).toEqual(designsOf(c.game, c.b));
    expect(info()).toBe('Mosse: 1');
    expect(sound.played).toEqual(['start', 'select', 'match_1', 'undo']);
    expect(sound.haptics).toEqual(['light', 'light', 'light']);
  });

  test('senza mosse non fa niente e non suona', async () => {
    await setup();
    await press('jars-undo');
    expect(sound.played).toEqual(['start']);
  });

  test('si possono annullare più mosse una dopo l\'altra', async () => {
    const c = findCase('moved');
    await setup(c.seed);
    await press(jarId(c.a));
    await press(jarId(c.b));
    const second = tapJar(tapJar(c.game, c.a).state, c.b).state;
    const next = findNext(second);
    await press(jarId(next[0]));
    await press(jarId(next[1]));
    expect(info()).toBe('Mosse: 2');
    await press('jars-undo');
    await press('jars-undo');
    c.game.jars.forEach((_, k) => expect(balls(k)).toEqual(designsOf(c.game, k)));
    expect(sound.played.filter((k) => k === 'undo')).toHaveLength(2);
  });
});

/** La prima mossa valida da uno stato. */
function findNext(state: JarsState): [number, number] {
  for (let a = 0; a < state.jars.length; a++) {
    for (let b = 0; b < state.jars.length; b++) {
      if (a !== b && state.jars[a].length && tapJar(tapJar(state, a).state, b).outcome === 'moved') return [a, b];
    }
  }
  throw new Error('nessuna mossa');
}

describe('aiuto', () => {
  test('mostra la mossa della soluzione: due barattoli con l\'anello giallo per 3,2 s e il messaggio con i loro numeri', async () => {
    const { game } = await setup();
    const expected = solveJars(game.jars) as readonly [number, number];
    await press('jars-hint');
    expect(hintedJars().sort()).toEqual([...expected].sort());
    // la cornice aggiunge il tetto delle 2 stelle a ogni messaggio, dopo un aiuto
    expect(note()).toBe(`Sposta il barattolo ${expected[0] + 1} nel barattolo ${expected[1] + 1} · con aiuto: massimo 2 ★`);
    expect(screen.getByTestId('jars-hint').props.accessibilityLabel).toBe('Aiuto (2)');
    expect(sound.played).toEqual(['start', 'select']);
    await wait(JARS_HINT_MS - 1);
    expect(hintedJars()).toHaveLength(2);
    expect(note()).not.toBeNull();
    await wait(1);
    expect(hintedJars()).toHaveLength(0);
    expect(note()).toBeNull();
  });

  test('l\'anello sta fuori dal barattolo, a 2 dal bordo, con gli angoli del barattolo più lo scarto', async () => {
    const { game } = await setup();
    const [from] = solveJars(game.jars) as readonly [number, number];
    await press('jars-hint');
    expect(styleOf(`jars-hint-${from}`)).toMatchObject({
      position: 'absolute',
      top: -HINT_RING_OUTSET,
      left: -HINT_RING_OUTSET,
      right: -HINT_RING_OUTSET,
      bottom: -HINT_RING_OUTSET,
      borderWidth: HINT_RING.width,
      borderColor: HINT_RING.color,
      borderTopLeftRadius: JAR.topRadius + HINT_RING_OUTSET,
      borderBottomRightRadius: JAR.bottomRadius + HINT_RING_OUTSET,
    });
  });

  test('chiedere ancora l\'aiuto rimette i 3,2 s', async () => {
    await setup();
    await press('jars-hint');
    await wait(2000);
    await press('jars-hint');
    await wait(JARS_HINT_MS - 1);
    expect(hintedJars()).toHaveLength(2);
    await wait(1);
    expect(hintedJars()).toHaveLength(0);
  });

  test('un aiuto non muove niente e non conta come mossa', async () => {
    const { game } = await setup();
    await press('jars-hint');
    expect(info()).toBe('Mosse: 0');
    game.jars.forEach((_, k) => expect(balls(k)).toEqual(designsOf(game, k)));
  });

  test('se da qui non trova soluzioni dice di usare Annulla, consuma l\'aiuto e non accende niente', async () => {
    await setup();
    hintMock.mockImplementationOnce((s: JarsState) => ({ state: { ...s, hintsUsed: s.hintsUsed + 1 }, move: null }));
    await press('jars-hint');
    expect(note()).toBe('Da qui non trovo soluzioni: usa Annulla per tornare indietro · con aiuto: massimo 2 ★');
    expect(hintedJars()).toHaveLength(0);
    expect(screen.getByTestId('jars-hint').props.accessibilityLabel).toBe('Aiuto (2)');
    expect(sound.played).toEqual(['start', 'select']);
  });

  test('finiti i tre aiuti: «blocked» e «Non ci sono più aiuti»', async () => {
    await setup();
    for (let n = 0; n < PUZZLE_HINTS; n++) await press('jars-hint');
    expect(sound.played).toEqual(['start', 'select', 'select', 'select']);
    await press('jars-hint');
    expect(sound.played.slice(-1)).toEqual(['blocked']);
    expect(note()).toContain('Non ci sono più aiuti');
  });
});

describe('vittoria', () => {
  /** Quante mosse servono ad arrivare in fondo con la soluzione dell'aiuto. */
  function solutionLength(game: JarsState): number {
    let state = game;
    let n = 0;
    while (!isJarsWon(state)) {
      const move = solveJars(state.jars) as readonly [number, number];
      state = tapJar(tapJar(state, move[0]).state, move[1]).state;
      n++;
    }
    return n;
  }

  test('finire con poche mosse: esito 400 ms dopo l\'ultima, 3 stelle, +2 ✨ la prima volta, scritti subito', async () => {
    const seed = 2;
    const game = createJars('easy', ANIMAL_DESIGNS, seed);
    const { store, onExit } = await setup(seed);
    expect(solutionLength(game)).toBeLessThanOrEqual(game.par * 1.3);
    await solve(game);
    expect(screen.queryByTestId('gift-body')).toBeNull();
    await wait(JARS_WIN_DELAY_MS - 1);
    expect(screen.queryByTestId('gift-body')).toBeNull();
    await wait(1);
    await act(async () => {});
    expect(screen.getByTestId('gift-body').props.children).toBe('★★★\nPrima vittoria: +2 monete');
    const after = await saved(store);
    expect(after.coins).toBe(4);
    expect(after.puzzles).toEqual({ 'jars:easy': 3 });
    await press('gift-ok');
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  // Mosse in più: scegliere, spostare e annullare conta una mossa ogni volta, e riporta la partita com'era
  test.each([[2, 1.3], [1, 2.2]] as const)('con le mosse oltre il limite delle %i stelle (%f volte il rimescolamento): %i stelle in meno', async (lost, factor) => {
    const seed = 2;
    const game = createJars('easy', ANIMAL_DESIGNS, seed);
    const [a, b] = findNext(game);
    const length = solutionLength(game);
    const extra = Math.max(0, Math.floor(game.par * factor) + 1 - length);
    await setup(seed);
    for (let n = 0; n < extra; n++) {
      await press(jarId(a));
      await press(jarId(b));
      await press('jars-undo');
    }
    await solve(game);
    const moves = extra + length;
    expect(info()).toBe(`Mosse: ${moves}`);
    const stars = jarsStars({ ...game, moves });
    expect(stars).toBe(lost === 2 ? 2 : 1);
    await wait(JARS_WIN_DELAY_MS);
    await act(async () => {});
    expect(screen.getByTestId('gift-body').props.children).toContain(`${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`);
  });

  test('con un aiuto al massimo 2 stelle', async () => {
    const seed = 2;
    const game = createJars('easy', ANIMAL_DESIGNS, seed);
    await setup(seed);
    await press('jars-hint');
    await solve(game);
    await wait(JARS_WIN_DELAY_MS);
    await act(async () => {});
    expect(screen.getByTestId('gift-body').props.children).toContain('★★☆');
  });

  test('a partita vinta i barattoli e «Annulla» non si toccano più', async () => {
    const seed = 2;
    const game = createJars('easy', ANIMAL_DESIGNS, seed);
    await setup(seed);
    expect(screen.getByTestId(jarId(0)).props.accessibilityState.disabled).toBe(false);
    await solve(game);
    expect(screen.getByTestId(jarId(0)).props.accessibilityState.disabled).toBe(true);
    const before = [...sound.played];
    await press('jars-undo');
    await press('jars-hint');
    expect(sound.played).toEqual(before);
    expect(note()).toBeNull();
  });
});

describe('uscita', () => {
  test('senza mosse (anche dopo aver scelto, un aiuto o un annulla a vuoto) la ✨ torna indietro', async () => {
    const { store, onExit, game } = await setup();
    await press(jarId(game.jars.findIndex((j) => j.length > 0)));
    await press('jars-hint');
    await press('jars-undo');
    await press('jars-back');
    await act(async () => {});
    expect((await saved(store)).coins).toBe(3);
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  test('dopo una mossa resta pagata, anche se poi si annulla', async () => {
    const c = findCase('moved');
    const { store } = await setup(c.seed);
    await press(jarId(c.a));
    await press(jarId(c.b));
    await press('jars-undo');
    await press('jars-back');
    await press('jars-leave-confirm');
    await act(async () => {});
    expect((await saved(store)).coins).toBe(2);
  });

  test('un tocco rifiutato non è una mossa: la ✨ torna', async () => {
    const c = findCase('different');
    const { store } = await setup(c.seed);
    await press(jarId(c.a));
    await press(jarId(c.b));
    await press('jars-back');
    await act(async () => {});
    expect((await saved(store)).coins).toBe(3);
  });
});
