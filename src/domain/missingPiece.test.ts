/** @jest-environment node */
import {
  MISSING_COLOR_THRESHOLDS,
  MISSING_CORRECT_MS,
  MISSING_ERROR_MS,
  MISSING_OPTIONS,
  MISSING_PIECE_SIZE,
  MISSING_QUESTIONS,
  MISSING_WIN_DELAY_MS,
  advanceMissing,
  canRefundMissing,
  colorDistance,
  createMissing,
  hintMissing,
  isMissingWon,
  pickOption,
  type MissingState,
  type Rgb,
} from './missingPiece';
import { PUZZLE_DIFFICULTIES, PUZZLE_HINTS, type PuzzleDifficulty } from './puzzles';

const ORIGINAL_HTML = 'reference/majoa-originale/Majoa Mahjong.html'; // percorso dalla radice del progetto
// Modulo di Node senza tipi nel progetto (`tsconfig.json` ha solo `jest`): `requireActual` lo restituisce come `any`.
const { readFileSync } = jest.requireActual('node:fs') as { readFileSync(path: string, encoding: 'utf8'): string };
const html = readFileSync(ORIGINAL_HTML, 'utf8');
const missingSource = html.slice(html.indexOf('function buildMissing'), html.indexOf('// ---- Sudoku'));
const distinctSource = html.slice(html.indexOf('function distinctPick'), html.indexOf('// ---- Pezzo mancante'));

const POOL = Array.from({ length: 28 }, (_, i) => i);
/** Colori qualsiasi, diversi per ogni disegno. */
const COLORS: Readonly<Record<number, Rgb>> = Object.fromEntries(POOL.map((i) => [i, [(i * 37) % 256, (i * 91) % 256, (i * 53) % 256] as Rgb]));
const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);

/** Un valore numerico dell'originale: il primo gruppo di `pattern` in `source`. */
function original(source: string, pattern: RegExp): number {
  const match = pattern.exec(source);
  if (!match) throw new Error(`${pattern} non trovato nell'originale`);
  return Number(match[1]);
}

/** Un array per difficoltà dell'originale, come `[3,4,5][r-1]`. */
function originalByDifficulty(source: string, name: string): Record<PuzzleDifficulty, number> {
  const match = new RegExp(`${name}=\\[(\\d+),(\\d+),(\\d+)\\]\\[r-1\\]`).exec(source);
  if (!match) throw new Error(`${name} non trovato nell'originale`);
  return { easy: Number(match[1]), medium: Number(match[2]), hard: Number(match[3]) };
}

/** Risponde giusto alla domanda in corso e passa alla prossima. */
function answerRight(state: MissingState): MissingState {
  return advanceMissing(pickOption(state, state.questions[state.current].correct));
}

/** Risponde giusto a tutte le domande, una volta per domanda (senza cicli che non finiscono se qualcosa non torna). */
function playToEnd(state: MissingState): MissingState {
  let current = state;
  for (let i = 0; i < state.questions.length; i++) current = answerRight(current);
  return current;
}

/** La prima risposta sbagliata della domanda in corso. */
function wrongIndex(state: MissingState): number {
  return state.questions[state.current].options.findIndex((_, i) => i !== state.questions[state.current].correct);
}

describe('numeri dell\'originale', () => {
  test('domande, risposte e lato del pezzo per difficoltà', () => {
    expect(MISSING_QUESTIONS).toEqual({ easy: 4, medium: 5, hard: 6 });
    expect(MISSING_OPTIONS).toEqual({ easy: 4, medium: 6, hard: 8 });
    expect(MISSING_PIECE_SIZE).toEqual({ easy: 24, medium: 20, hard: 16 });
  });

  test('tempi: pausa dopo la risposta giusta, lampeggio dell\'errore, attesa della vittoria', () => {
    expect(MISSING_CORRECT_MS).toBe(original(missingSource, /puz\.lockQ=false;nextQ\(\);\},(\d+)\)/));
    expect(MISSING_ERROR_MS).toBe(original(missingSource, /classList\.remove\('bad'\);\},(\d+)\)/));
    expect(MISSING_WIN_DELAY_MS).toBe(original(missingSource, /puzWin\(st,(\d+)\)/));
  });

  test('soglie di colore: da 80 a 0 a passi di 20', () => {
    const start = original(distinctSource, /th=(\d+);th>=0/);
    const end = original(distinctSource, /th>=(\d+);th-=/);
    const step = original(distinctSource, /th-=(\d+)\)/);
    const expected: number[] = [];
    for (let th = start; th >= end; th -= step) expected.push(th);
    expect(MISSING_COLOR_THRESHOLDS).toEqual(expected);
  });
});

describe('una partita nuova', () => {
  test.each(PUZZLE_DIFFICULTIES)('%s: domande, risposte e pezzo come da difficoltà', (difficulty) => {
    const state = createMissing(difficulty, POOL, COLORS, 7);
    expect(state.questions).toHaveLength(MISSING_QUESTIONS[difficulty]);
    for (const q of state.questions) {
      expect(q.options).toHaveLength(MISSING_OPTIONS[difficulty]);
      expect(q.size).toBe(MISSING_PIECE_SIZE[difficulty]);
    }
    expect(state).toMatchObject({ difficulty, seed: 7, current: 0, removed: [], lock: 'none', errors: 0, moves: 0, hintsUsed: 0 });
    expect(isMissingWon(state)).toBe(false);
  });

  test('stesso seme, stessa partita; semi diversi, partite diverse', () => {
    expect(createMissing('hard', POOL, COLORS, 5)).toEqual(createMissing('hard', POOL, COLORS, 5));
    expect(createMissing('hard', POOL, COLORS, 5)).not.toEqual(createMissing('hard', POOL, COLORS, 6));
  });

  test('le risposte sono disegni diversi del gruppo, e il giusto è l\'animale intero, indicato da `correct`', () => {
    for (const difficulty of PUZZLE_DIFFICULTIES) {
      for (const seed of SEEDS) {
        for (const q of createMissing(difficulty, POOL, COLORS, seed).questions) {
          expect(new Set(q.options).size).toBe(q.options.length);
          expect(q.options.every((o) => POOL.includes(o))).toBe(true);
          expect(q.options[q.correct]).toBe(q.design);
        }
      }
    }
  });

  test('il giusto non sta sempre nella stessa posizione', () => {
    const positions = new Set(SEEDS.flatMap((seed) => createMissing('hard', POOL, COLORS, seed).questions.map((q) => q.correct)));
    expect(positions.size).toBe(MISSING_OPTIONS.hard);
  });

  test('gli animali delle domande possono ripetersi, come nell\'originale', () => {
    const repeated = SEEDS.some((seed) => {
      const designs = createMissing('hard', [0, 1], COLORS, seed).questions.map((q) => q.design);
      return new Set(designs).size < designs.length;
    });
    expect(repeated).toBe(true);
  });

  test('con meno disegni delle risposte restano tutti quelli che ci sono', () => {
    const q = createMissing('hard', [3, 4, 5], COLORS, 1).questions[0];
    expect([...q.options].sort()).toEqual([3, 4, 5]);
  });
});

describe('il quadrato tolto', () => {
  const centerX = original(missingSource, /cx=(\d+)\+Math\.cos/);
  const centerY = original(missingSource, /cy=(\d+)\+Math\.sin/);
  const maxOffset = original(missingSource, /rad=Math\.random\(\)\*(\d+)/);
  const minX = original(missingSource, /rx=Math\.max\((\d+),/);
  const maxRight = original(missingSource, /Math\.min\((\d+)-w,cx-w\/2\)/);
  const minY = original(missingSource, /ry=Math\.max\((\d+),/);
  const maxBottom = original(missingSource, /Math\.min\((\d+)-w,cy-w\/2\)/);

  test.each(PUZZLE_DIFFICULTIES)('%s: il centro è a meno di 9 dal centro del disegno e i margini dell\'originale non scattano mai', (difficulty) => {
    const size = MISSING_PIECE_SIZE[difficulty];
    let farthest = 0;
    for (const seed of SEEDS) {
      for (const q of createMissing(difficulty, POOL, COLORS, seed).questions) {
        const distance = Math.hypot(q.x + size / 2 - centerX, q.y + size / 2 - centerY);
        farthest = Math.max(farthest, distance);
        expect(distance).toBeLessThanOrEqual(maxOffset + 0.1); // 0,1 per l'arrotondamento a un decimale
        expect(q.x).toBeGreaterThanOrEqual(minX);
        expect(q.x).toBeLessThanOrEqual(maxRight - size);
        expect(q.y).toBeGreaterThanOrEqual(minY);
        expect(q.y).toBeLessThanOrEqual(maxBottom - size);
      }
    }
    expect(farthest).toBeGreaterThan(maxOffset - 3); // lo scarto si usa davvero
  });

  test('anche agli estremi dello scarto il quadrato resta dentro i margini', () => {
    for (const difficulty of PUZZLE_DIFFICULTIES) {
      const size = MISSING_PIECE_SIZE[difficulty];
      expect(centerX - maxOffset - size / 2).toBeGreaterThanOrEqual(minX);
      expect(centerX + maxOffset + size / 2).toBeLessThanOrEqual(maxRight);
      expect(centerY - maxOffset - size / 2).toBeGreaterThanOrEqual(minY);
      expect(centerY + maxOffset + size / 2).toBeLessThanOrEqual(maxBottom);
    }
  });

  test('le coordinate hanno un decimale', () => {
    for (const seed of SEEDS) {
      for (const q of createMissing('easy', POOL, COLORS, seed).questions) {
        expect(Math.round(q.x * 10)).toBeCloseTo(q.x * 10, 9);
        expect(Math.round(q.y * 10)).toBeCloseTo(q.y * 10, 9);
      }
    }
  });
});

describe('colori delle risposte sbagliate', () => {
  // Tre disegni sulla stessa retta: 0 e 2 distano 140, 0-1 e 1-2 distano 70.
  const LINE: Readonly<Record<number, Rgb>> = { 0: [0, 0, 0], 1: [70, 0, 0], 2: [140, 0, 0] };

  test('si sceglie la soglia più alta che basta: 80 se c\'è un animale abbastanza diverso', () => {
    const easy = SEEDS.flatMap((seed) => createMissing('easy', [0, 1, 2], LINE, seed).questions); // una sola sbagliata
    const forZero = easy.filter((q) => q.design === 0);
    const forTwo = easy.filter((q) => q.design === 2);
    expect(forZero.length).toBeGreaterThan(10);
    expect(forTwo.length).toBeGreaterThan(10);
    for (const q of forZero) expect(q.options).toContain(2);
    for (const q of forTwo) expect(q.options).toContain(0);
  });

  test('se nessuno è abbastanza diverso si scende di soglia: a 60 vanno bene anche quelli a distanza 70', () => {
    const easy = SEEDS.flatMap((seed) => createMissing('easy', [0, 1, 2], LINE, seed).questions.filter((q) => q.design === 1));
    expect(easy.length).toBeGreaterThan(10);
    const wrong = new Set(easy.map((q) => q.options.find((o) => o !== 1)));
    expect(wrong).toEqual(new Set([0, 2]));
  });

  test('una distanza di esattamente 80 basta: la soglia è inclusa', () => {
    const edge: Readonly<Record<number, Rgb>> = { 0: [0, 0, 0], 1: [80, 0, 0], 2: [70, 0, 0] };
    const forZero = SEEDS.flatMap((seed) => createMissing('easy', [0, 1, 2], edge, seed).questions.filter((q) => q.design === 0));
    expect(forZero.length).toBeGreaterThan(10);
    for (const q of forZero) expect(q.options).toContain(1);
  });

  test('con colori tutti uguali le risposte ci sono lo stesso', () => {
    const same: Record<number, Rgb> = Object.fromEntries(POOL.map((i) => [i, [10, 10, 10] as Rgb]));
    for (const q of createMissing('hard', POOL, same, 3).questions) expect(new Set(q.options).size).toBe(MISSING_OPTIONS.hard);
  });

  test('le sbagliate distano almeno 80 dal giusto e tra loro quando i colori lo permettono', () => {
    const spread: Record<number, Rgb> = Object.fromEntries(POOL.map((i) => [i, [(i % 7) * 40, (Math.floor(i / 7) % 4) * 80, (i % 3) * 100] as Rgb]));
    for (const seed of SEEDS) {
      for (const q of createMissing('medium', POOL, spread, seed).questions) {
        for (let a = 0; a < q.options.length; a++) {
          for (let b = a + 1; b < q.options.length; b++) {
            expect(colorDistance(spread[q.options[a]], spread[q.options[b]])).toBeGreaterThanOrEqual(80);
          }
        }
      }
    }
  });

  test('distanza di colore euclidea', () => {
    expect(colorDistance([0, 0, 0], [3, 4, 0])).toBe(5);
    expect(colorDistance([10, 20, 30], [10, 20, 30])).toBe(0);
  });
});

describe('rispondere', () => {
  const start = createMissing('medium', POOL, COLORS, 11);

  test('la giusta conta una mossa, non un errore, e blocca finché non si passa avanti', () => {
    const q = start.questions[0];
    const after = pickOption(start, q.correct);
    expect(after).toMatchObject({ moves: 1, errors: 0, lock: 'correct', current: 0 });
    expect(pickOption(after, wrongIndex(after))).toBe(after);
    expect(pickOption(after, q.correct)).toBe(after);
  });

  test('una sbagliata conta una mossa e un errore, e si può riprovare', () => {
    const after = pickOption(start, wrongIndex(start));
    expect(after).toMatchObject({ moves: 1, errors: 1, lock: 'none', current: 0 });
    expect(isMissingWon(after)).toBe(false);
  });

  test('la stessa sbagliata, toccata di nuovo, conta un altro errore', () => {
    const i = wrongIndex(start);
    expect(pickOption(pickOption(pickOption(start, i), i), i)).toMatchObject({ moves: 3, errors: 3 });
  });

  test('risposte che non esistono non fanno niente', () => {
    expect(pickOption(start, -1)).toBe(start);
    expect(pickOption(start, MISSING_OPTIONS.medium)).toBe(start);
    expect(pickOption(start, 99)).toBe(start);
  });

  test('si passa alla domanda dopo solo dopo una risposta giusta', () => {
    expect(advanceMissing(start)).toBe(start);
    const wrong = pickOption(start, wrongIndex(start));
    expect(advanceMissing(wrong)).toBe(wrong);
    const next = advanceMissing(pickOption(start, start.questions[0].correct));
    expect(next).toMatchObject({ current: 1, lock: 'none', removed: [], moves: 1, errors: 0 });
  });

  test('con la domanda dopo si ricomincia con tutte le risposte', () => {
    const hinted = hintMissing(start);
    expect(hinted?.removed).toHaveLength(1);
    const next = answerRight(hinted as MissingState);
    expect(next.removed).toEqual([]);
    expect(next.hintsUsed).toBe(1);
  });

  test('si vince dopo l\'ultima domanda, non prima', () => {
    let state = start;
    for (let i = 0; i < MISSING_QUESTIONS.medium - 1; i++) {
      state = answerRight(state);
      expect(isMissingWon(state)).toBe(false);
    }
    const last = pickOption(state, state.questions[state.current].correct);
    expect(isMissingWon(last)).toBe(false); // si aspetta ancora la pausa
    const won = advanceMissing(last);
    expect(isMissingWon(won)).toBe(true);
    expect(won.current).toBe(MISSING_QUESTIONS.medium);
    expect(won.moves).toBe(MISSING_QUESTIONS.medium);
    expect(pickOption(won, 0)).toBe(won);
  });

  test('una partita senza errori ha 0 errori e tante mosse quante le domande', () => {
    const state = playToEnd(createMissing('hard', POOL, COLORS, 2));
    expect(isMissingWon(state)).toBe(true);
    expect(state).toMatchObject({ errors: 0, moves: MISSING_QUESTIONS.hard });
  });
});

describe('aiuto', () => {
  const start = createMissing('hard', POOL, COLORS, 21);

  test('toglie una risposta sbagliata, mai la giusta, e conta un aiuto', () => {
    for (const seed of SEEDS) {
      const state = createMissing('hard', POOL, COLORS, seed);
      const hinted = hintMissing(state) as MissingState;
      expect(hinted.hintsUsed).toBe(1);
      expect(hinted.removed).toHaveLength(1);
      expect(hinted.removed[0]).not.toBe(state.questions[0].correct);
      expect(hinted).toMatchObject({ moves: 0, errors: 0, current: 0, lock: 'none' });
    }
  });

  test('stesso stato, stessa risposta tolta; la scelta non è sempre la stessa', () => {
    expect(hintMissing(start)).toEqual(hintMissing(start));
    const removed = new Set(SEEDS.map((seed) => (hintMissing(createMissing('hard', POOL, COLORS, seed)) as MissingState).removed[0]));
    expect(removed.size).toBeGreaterThan(3);
  });

  test('una risposta tolta non si tocca più e non conta nulla', () => {
    const hinted = hintMissing(start) as MissingState;
    expect(pickOption(hinted, hinted.removed[0])).toBe(hinted);
  });

  test('ogni aiuto toglie una risposta diversa, fino a un massimo di 3 aiuti', () => {
    let state = start;
    for (let i = 0; i < PUZZLE_HINTS; i++) state = hintMissing(state) as MissingState;
    expect(new Set(state.removed).size).toBe(PUZZLE_HINTS);
    expect(state.removed).not.toContain(state.questions[0].correct);
    expect(state.hintsUsed).toBe(PUZZLE_HINTS);
    expect(hintMissing(state)).toBeNull();
  });

  test('il limite di 3 vale per tutta la partita, non per domanda', () => {
    let state = start;
    for (let i = 0; i < PUZZLE_HINTS; i++) state = hintMissing(state) as MissingState;
    expect(hintMissing(answerRight(state))).toBeNull();
  });

  test('se non resta nessuna sbagliata non si consuma (facile: 3 sbagliate tolte con 3 aiuti)', () => {
    const easy = createMissing('easy', POOL, COLORS, 4);
    let state: MissingState = easy;
    for (let i = 0; i < PUZZLE_HINTS; i++) state = hintMissing(state) as MissingState;
    expect(state.removed).toHaveLength(3);
    expect(hintMissing(state)).toBeNull();
    expect(state.hintsUsed).toBe(3);
  });

  test('con la domanda dopo l\'aiuto si può usare di nuovo', () => {
    const easy = createMissing('easy', POOL, COLORS, 4);
    const next = answerRight(hintMissing(easy) as MissingState);
    expect(hintMissing(next)).toMatchObject({ hintsUsed: 2, removed: [expect.any(Number)] });
  });

  test('non si usa durante la pausa dopo una risposta giusta né a partita vinta', () => {
    const waiting = pickOption(start, start.questions[0].correct);
    expect(hintMissing(waiting)).toBeNull();
    const won = playToEnd(createMissing('easy', POOL, COLORS, 4));
    expect(isMissingWon(won)).toBe(true);
    expect(hintMissing(won)).toBeNull();
  });

  test('anche dopo un errore l\'aiuto toglie una sbagliata', () => {
    const wrong = pickOption(start, wrongIndex(start));
    const hinted = hintMissing(wrong) as MissingState;
    expect(hinted).toMatchObject({ errors: 1, moves: 1, hintsUsed: 1 });
  });
});

describe('rimborso', () => {
  const start = createMissing('easy', POOL, COLORS, 9);

  test('si esce senza aver toccato niente: la ✨ torna indietro', () => {
    expect(canRefundMissing(start)).toBe(true);
  });

  test('dopo una risposta, giusta o sbagliata, non torna', () => {
    expect(canRefundMissing(pickOption(start, start.questions[0].correct))).toBe(false);
    expect(canRefundMissing(pickOption(start, wrongIndex(start)))).toBe(false);
  });

  test('l\'aiuto da solo non toglie il rimborso (non è una mossa)', () => {
    expect(canRefundMissing(hintMissing(start) as MissingState)).toBe(true);
  });

  test('a partita vinta non torna, nemmeno con le mosse a zero', () => {
    expect(canRefundMissing({ ...start, current: MISSING_QUESTIONS.easy })).toBe(false);
  });
});
