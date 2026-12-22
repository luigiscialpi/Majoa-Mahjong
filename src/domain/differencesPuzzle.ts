import { createRng } from './prng';
import { PUZZLE_HINTS, starsByErrors, type PuzzleDifficulty } from './puzzles';
import type { Stars } from './stars';

// Trova le differenze (`docs/gioco-originale.md`, sezione 8; `buildDiff` nell'originale): due griglie di animali, nella seconda
// alcuni sono cambiati in modo ben visibile; si toccano nella seconda. Ogni tocco su un animale uguale conta un errore, anche
// ripetuto sullo stesso. Macchina a stati pura: la schermata chiama `tapDifference` e `hintDifference`.

/** Colonne, righe e differenze per difficoltà (`[{c:3,r:2,d:3},{c:3,r:3,d:4},{c:4,r:3,d:5}]`). */
export const DIFFERENCES_CONFIG: Readonly<Record<PuzzleDifficulty, { readonly columns: number; readonly rows: number; readonly differences: number }>> = {
  easy: { columns: 3, rows: 2, differences: 3 },
  medium: { columns: 3, rows: 3, differences: 4 },
  hard: { columns: 4, rows: 3, differences: 5 },
};

/** I cinque modi di cambiare un animale: un altro animale, il colore ruotato, un fiocco in più, più piccolo, assente. */
export const DIFFERENCE_KINDS = ['swap', 'hue', 'badge', 'small', 'gone'] as const;
export type DifferenceKind = (typeof DIFFERENCE_KINDS)[number];

/** Gli oggetti in più, uno per differenza in ordine (`badges[j % 5]`). */
export const DIFFERENCE_BADGES: readonly string[] = ['🎀', '⭐', '🎩', '💎', '🌸'];

/** Il colore ruotato: `hue-rotate(150deg) saturate(1.5)`. */
export const HUE_ROTATE_DEGREES = 150;
export const HUE_SATURATE = 1.5;
/** L'animale «più piccolo»: `scale(.6)`. */
export const SMALL_SCALE = 0.6;

/** Dopo l'ultima differenza trovata, prima dell'esito (ms). */
export const DIFFERENCES_WIN_DELAY_MS = 500;
/** Quanto resta rosso e scuote un animale sbagliato (ms, solo animazione). */
export const DIFFERENCES_ERROR_MS = 450;
/** L'aiuto 💡 fa lampeggiare una differenza per 3 s. */
export const DIFFERENCES_HINT_MS = 3000;

/** Una differenza: in che casella, di che tipo e con quale animale (`swap`) o oggetto (`badge`). */
export type Difference = { readonly cell: number; readonly kind: DifferenceKind; readonly design: number; readonly badge: string };

export type DifferencesState = {
  readonly difficulty: PuzzleDifficulty;
  readonly columns: number;
  readonly rows: number;
  /** L'animale di ogni casella, uguale nelle due griglie tranne che nelle differenze. */
  readonly base: readonly number[];
  /** Le differenze, nell'ordine in cui le sceglie l'originale (l'aiuto mostra la prima non trovata). */
  readonly differences: readonly Difference[];
  /** Le caselle già trovate, nell'ordine in cui sono state toccate. */
  readonly found: readonly number[];
  readonly errors: number;
  /** I tocchi su caselle non ancora trovate (`puz.moves` dell'originale): con zero tocchi l'uscita rende la ✨. */
  readonly taps: number;
  readonly hintsUsed: number;
};

/**
 * Una partita nuova. L'ordine dei sorteggi è quello di `buildDiff`: gli animali delle caselle, dove sono le differenze, gli animali
 * di ricambio (mai uno già in griglia), il tipo di ogni differenza (tutti diversi, perché sono al più cinque).
 */
export function createDifferences(difficulty: PuzzleDifficulty, pool: readonly number[], seed: number): DifferencesState {
  const { columns, rows, differences: count } = DIFFERENCES_CONFIG[difficulty];
  const cells = columns * rows;
  if (pool.length < cells + count) throw new RangeError(`servono almeno ${cells + count} animali, ce ne sono ${pool.length}`);
  const rng = createRng(seed);
  const base = rng.shuffle([...pool]).slice(0, cells);
  const where = rng.shuffle(base.map((_, k) => k)).slice(0, count);
  const spare = rng.shuffle(pool.filter((design) => !base.includes(design))).slice(0, count);
  const kinds = rng.shuffle([...DIFFERENCE_KINDS]).slice(0, count);
  const differences = where.map((cell, j): Difference => ({ cell, kind: kinds[j], design: spare[j], badge: DIFFERENCE_BADGES[j % DIFFERENCE_BADGES.length] }));
  return { difficulty, columns, rows, base, differences, found: [], errors: 0, taps: 0, hintsUsed: 0 };
}

export function isDifferencesWon(state: DifferencesState): boolean {
  return state.found.length === state.differences.length;
}

/** La differenza di una casella, se c'è. */
export function differenceAt(state: DifferencesState, cell: number): Difference | undefined {
  return state.differences.find((d) => d.cell === cell);
}

/**
 * Un tocco nella seconda griglia. Una differenza si trova; un animale uguale conta un errore, anche se è già rosso; una
 * differenza già trovata o una partita vinta non fanno niente (lo stato resta lo stesso).
 */
export function tapDifference(state: DifferencesState, cell: number): DifferencesState {
  if (isDifferencesWon(state) || cell < 0 || cell >= state.base.length || state.found.includes(cell)) return state;
  const taps = state.taps + 1;
  return differenceAt(state, cell) ? { ...state, taps, found: [...state.found, cell] } : { ...state, taps, errors: state.errors + 1 };
}

/** L'aiuto: la prima differenza non ancora trovata, nell'ordine dell'originale. `null` senza aiuti o senza differenze da mostrare. */
export function hintDifference(state: DifferencesState): { state: DifferencesState; cell: number } | null {
  if (state.hintsUsed >= PUZZLE_HINTS || isDifferencesWon(state)) return null;
  const next = state.differences.find((d) => !state.found.includes(d.cell));
  return next ? { state: { ...state, hintsUsed: state.hintsUsed + 1 }, cell: next.cell } : null;
}

/** Nessun errore 3 stelle, fino a 2 errori 2, altrimenti 1 (`starsBy(puz.errors, 0, 2)`). */
export function differencesStars(state: DifferencesState): Stars {
  return starsByErrors(state.errors);
}

/** Uscire adesso rende la ✨: nessun tocco su una casella non trovata e partita non finita (un aiuto non conta). */
export function canRefundDifferences(state: DifferencesState): boolean {
  return state.taps === 0 && !isDifferencesWon(state);
}
