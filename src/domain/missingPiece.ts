import { createRng, hashSeed, type Rng } from './prng';
import { PUZZLE_HINTS, type PuzzleDifficulty } from './puzzles';

// Pezzo mancante (`docs/gioco-originale.md`, sezione 8; `buildMissing` e `distinctPick` nell'originale): un animale con un quadrato
// tolto e, sotto, lo stesso punto di animali diversi: si tocca quello giusto. Ogni tocco su uno sbagliato conta un errore, anche
// ripetuto sullo stesso pezzo. Macchina a stati pura: la schermata chiama `pickOption`, poi `advanceMissing` dopo `MISSING_CORRECT_MS`.

/** Domande per difficoltà (riequilibrate). */
export const MISSING_QUESTIONS: Readonly<Record<PuzzleDifficulty, number>> = { easy: 4, medium: 5, hard: 6 };
/** Risposte per domanda: quella giusta e le sbagliate. */
export const MISSING_OPTIONS: Readonly<Record<PuzzleDifficulty, number>> = { easy: 4, medium: 6, hard: 8 };
/** Lato del quadrato tolto, nel disegno di 60×80. */
export const MISSING_PIECE_SIZE: Readonly<Record<PuzzleDifficulty, number>> = { easy: 24, medium: 20, hard: 16 };

/** Dopo una risposta giusta, prima della domanda dopo (ms). */
export const MISSING_CORRECT_MS = 650;
/** Quanto lampeggia la risposta sbagliata (ms, solo animazione). */
export const MISSING_ERROR_MS = 450;
/** Dopo l'ultima domanda, prima dell'esito (ms). */
export const MISSING_WIN_DELAY_MS = 300;

/** Soglie di distanza di colore tra le risposte: si prova la prima e, se non bastano animali, la successiva. */
export const MISSING_COLOR_THRESHOLDS: readonly number[] = [80, 60, 40, 20, 0];

/** Il quadrato tolto ha il centro vicino al centro del disegno di 60×80, fino a `MAX_OFFSET` di scarto. */
const CENTER_X = 30;
const CENTER_Y = 42;
const MAX_OFFSET = 9;

export type Rgb = readonly [number, number, number];

export function colorDistance(a: Rgb, b: Rgb): number {
  return Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
}

/** Un decimale, come i `viewBox` dell'originale: il buco e i ritagli usano gli stessi numeri. */
function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export type MissingQuestion = {
  /** L'animale intero. */
  readonly design: number;
  /** Il quadrato tolto, nel disegno di 60×80: angolo in alto a sinistra e lato. */
  readonly x: number;
  readonly y: number;
  readonly size: number;
  /** I disegni tra cui scegliere (il giusto è `design`), mescolati. */
  readonly options: readonly number[];
  /** Posizione di `design` in `options`. */
  readonly correct: number;
};

/** Cosa si sta aspettando: nulla, o che finisca la pausa dopo una risposta giusta. Nel frattempo le risposte non si toccano. */
export type MissingLock = 'none' | 'correct';

export type MissingState = {
  readonly difficulty: PuzzleDifficulty;
  /** Il seme della partita: serve anche a scegliere la risposta tolta dall'aiuto. */
  readonly seed: number;
  readonly questions: readonly MissingQuestion[];
  /** La domanda in corso (da 0); uguale al numero di domande a partita vinta. */
  readonly current: number;
  /** Le risposte tolte dall'aiuto nella domanda in corso (posizioni in `options`). */
  readonly removed: readonly number[];
  readonly lock: MissingLock;
  readonly errors: number;
  /** Risposte toccate, giuste o sbagliate (`moves` nell'originale). */
  readonly moves: number;
  readonly hintsUsed: number;
};

/** `n` disegni diversi da `except`: su `easy` di colore ben diverso (`distinctPick`), su `medium`/`hard` di colore più vicino così conta il tratto. */
function pickDistractors(n: number, except: number, difficulty: PuzzleDifficulty, pool: readonly number[], colors: Readonly<Record<number, Rgb>>, rng: Rng): number[] {
  const candidates = rng.shuffle(pool.filter((d) => d !== except));
  if (difficulty !== 'easy') {
    const byCloseness = [...candidates].sort((a, b) => colorDistance(colors[a], colors[except]) - colorDistance(colors[b], colors[except]));
    const window = difficulty === 'hard' ? n : Math.min(byCloseness.length, n + 3);
    return rng.shuffle(byCloseness.slice(0, window)).slice(0, n);
  }
  for (const threshold of MISSING_COLOR_THRESHOLDS) {
    const picked: number[] = [];
    const taken: Rgb[] = [colors[except]];
    for (const c of candidates) {
      if (picked.length >= n) break;
      if (taken.every((color) => colorDistance(colors[c], color) >= threshold)) {
        picked.push(c);
        taken.push(colors[c]);
      }
    }
    if (picked.length >= n) return picked;
  }
  return candidates.slice(0, n);
}

function createQuestion(difficulty: PuzzleDifficulty, pool: readonly number[], colors: Readonly<Record<number, Rgb>>, rng: Rng): MissingQuestion {
  const design = pool[rng.int(pool.length)];
  const size = MISSING_PIECE_SIZE[difficulty];
  const angle = rng.next() * 2 * Math.PI;
  const radius = rng.next() * MAX_OFFSET;
  const cx = CENTER_X + Math.cos(angle) * radius;
  const cy = CENTER_Y + Math.sin(angle) * radius;
  // ponytail: l'originale tiene il quadrato dentro i margini 4 (a destra e a sinistra) e 8 (in alto e in basso); con questi lati e
  // questo scarto non scatta mai, quindi qui non c'è (il test lo verifica).
  const x = round1(cx - size / 2);
  const y = round1(cy - size / 2);
  const options = rng.shuffle([design, ...pickDistractors(MISSING_OPTIONS[difficulty] - 1, design, difficulty, pool, colors, rng)]);
  return { design, x, y, size, options, correct: options.indexOf(design) };
}

/** Una partita nuova: ogni domanda ha un animale a caso di `pool` (può tornare), il suo quadrato tolto e le risposte. Stesso seme, stessa partita. */
export function createMissing(difficulty: PuzzleDifficulty, pool: readonly number[], colors: Readonly<Record<number, Rgb>>, seed: number): MissingState {
  const rng = createRng(seed);
  const questions = Array.from({ length: MISSING_QUESTIONS[difficulty] }, () => createQuestion(difficulty, pool, colors, rng));
  return { difficulty, seed, questions, current: 0, removed: [], lock: 'none', errors: 0, moves: 0, hintsUsed: 0 };
}

export function isMissingWon(state: MissingState): boolean {
  return state.current >= state.questions.length;
}

/**
 * Tocca la risposta `index` della domanda in corso: ogni tocco conta una mossa. La giusta blocca le risposte finché la schermata
 * non chiama `advanceMissing`; una sbagliata conta un errore, anche se è la stessa di prima. Non fa niente durante la pausa,
 * a partita vinta, per una risposta tolta dall'aiuto o che non esiste.
 */
export function pickOption(state: MissingState, index: number): MissingState {
  if (state.lock !== 'none' || isMissingWon(state) || state.removed.includes(index)) return state;
  const question = state.questions[state.current];
  if (index < 0 || index >= question.options.length) return state;
  const moves = state.moves + 1;
  return index === question.correct ? { ...state, moves, lock: 'correct' } : { ...state, moves, errors: state.errors + 1 };
}

/** Finisce la pausa dopo una risposta giusta (dopo `MISSING_CORRECT_MS`): passa alla domanda dopo, o alla vittoria dopo l'ultima. */
export function advanceMissing(state: MissingState): MissingState {
  return state.lock === 'correct' ? { ...state, current: state.current + 1, removed: [], lock: 'none' } : state;
}

/** Le risposte sbagliate che l'aiuto può ancora togliere: non la giusta e non quelle già tolte. */
function wrongOptions(state: MissingState): number[] {
  const question = state.questions[state.current];
  return question.options.flatMap((_, i) => (i !== question.correct && !state.removed.includes(i) ? [i] : []));
}

/**
 * Aiuto 💡: toglie una risposta sbagliata a caso dalla domanda in corso. `null` se ne sono già stati usati 3, se si sta aspettando,
 * se è finita o se non ne restano (allora l'aiuto non si consuma).
 */
export function hintMissing(state: MissingState): MissingState | null {
  if (state.hintsUsed >= PUZZLE_HINTS || state.lock !== 'none' || isMissingWon(state)) return null;
  const wrong = wrongOptions(state);
  if (wrong.length === 0) return null;
  const pick = wrong[createRng(hashSeed('missing-hint', state.seed, state.current)).int(wrong.length)];
  return { ...state, hintsUsed: state.hintsUsed + 1, removed: [...state.removed, pick] };
}

/** Si esce senza aver toccato nessuna risposta e senza vincere: la ✨ torna indietro, come nell'originale. */
export function canRefundMissing(state: MissingState): boolean {
  return state.moves === 0 && !isMissingWon(state);
}
