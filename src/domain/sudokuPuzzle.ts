import { createRng, hashSeed, type Rng } from './prng';
import { PUZZLE_HINTS, type PuzzleDifficulty } from './puzzles';
import type { Stars } from './stars';

// Sudoku degli animali (`docs/gioco-originale.md`, sezione 8; `buildSudoku` e `sudoGen` nell'originale): griglia 4×4 con quattro
// animali al posto dei numeri; righe, colonne e quadrati 2×2 senza ripetizioni. Un animale sbagliato non entra e conta come errore.
// Macchina a stati pura: la schermata chiama `selectCell`, `placeValue` e `hintSudoku`.

/** Caselle vuote per difficoltà (come l'originale). */
export const SUDOKU_BLANKS: Readonly<Record<PuzzleDifficulty, number>> = { easy: 6, medium: 8, hard: 10 };
export const SUDOKU_CELLS = 16;
/** Quanto lampeggia la casella sbagliata (ms, solo animazione). */
export const SUDOKU_ERROR_MS = 450;
/** Dopo l'ultima casella, prima dell'esito (ms). */
export const SUDOKU_WIN_DELAY_MS = 400;

export type SudokuState = {
  readonly difficulty: PuzzleDifficulty;
  /** Il seme della partita: serve anche a scegliere la casella dell'aiuto. */
  readonly seed: number;
  /** Il valore giusto (0-3) di ogni casella. */
  readonly solution: readonly number[];
  /** Il valore messo in ogni casella (0-3), o -1 se è vuota. */
  readonly grid: readonly number[];
  /** Caselle date dall'inizio, che non si toccano. */
  readonly fixed: readonly boolean[];
  /** Il disegno dei quattro animali: il valore `v` si mostra con `symbols[v]`. */
  readonly symbols: readonly number[];
  /** Casella scelta, o -1. */
  readonly selected: number;
  readonly errors: number;
  /** Valori messi o tolti (non le scelte di casella né gli aiuti). */
  readonly moves: number;
  readonly hintsUsed: number;
};

/** Se `v` si può mettere in `pos` senza ripetersi nella riga, nella colonna e nel quadrato 2×2. */
function allowed(g: readonly number[], pos: number, v: number): boolean {
  const r = Math.floor(pos / 4);
  const c = pos % 4;
  const br = r - (r % 2);
  const bc = c - (c % 2);
  for (let k = 0; k < 4; k++) {
    if (g[r * 4 + k] === v || g[k * 4 + c] === v || g[(br + (k >> 1)) * 4 + bc + (k & 1)] === v) return false;
  }
  return true;
}

function fill(g: number[], pos: number, rng: Rng): boolean {
  if (pos === SUDOKU_CELLS) return true;
  for (const v of rng.shuffle([0, 1, 2, 3])) {
    if (!allowed(g, pos, v)) continue;
    g[pos] = v;
    if (fill(g, pos + 1, rng)) return true;
    g[pos] = -1;
  }
  return false;
}

/** Conta le soluzioni di `g` (modifica la copia che riceve), fermandosi a `limit` (`sudoSolve`). */
export function countSolutions(g: number[], limit: number): number {
  const i = g.indexOf(-1);
  if (i < 0) return 1;
  let n = 0;
  for (let v = 0; v < 4 && n < limit; v++) {
    if (!allowed(g, i, v)) continue;
    g[i] = v;
    n += countSolutions(g, limit - n);
    g[i] = -1;
  }
  return n;
}

/**
 * Una griglia piena a caso, da cui si tolgono caselle una alla volta, nell'ordine a caso, tenendo solo le tolte dopo le quali
 * la soluzione resta una sola (`sudoGen`). Come nell'originale, se non se ne riescono a togliere abbastanza restano di meno.
 */
function generate(blanks: number, rng: Rng): { solution: number[]; grid: number[] } {
  const g: number[] = Array.from({ length: SUDOKU_CELLS }, () => -1);
  fill(g, 0, rng);
  const solution = g.slice();
  const order = rng.shuffle(Array.from({ length: SUDOKU_CELLS }, (_, i) => i));
  let removed = 0;
  for (let i = 0; i < SUDOKU_CELLS && removed < blanks; i++) {
    const p = order[i];
    const keep = g[p];
    g[p] = -1;
    if (countSolutions(g.slice(), 2) === 1) removed++;
    else g[p] = keep;
  }
  return { solution, grid: g };
}

/** Una partita nuova: quattro animali diversi presi a caso da `pool`, e una griglia con soluzione unica. Stesso seme, stessa partita. */
export function createSudoku(difficulty: PuzzleDifficulty, pool: readonly number[], seed: number): SudokuState {
  const rng = createRng(seed);
  const { solution, grid } = generate(SUDOKU_BLANKS[difficulty], rng);
  const symbols = rng.shuffle([...pool]).slice(0, 4);
  return { difficulty, seed, solution, grid, fixed: grid.map((v) => v >= 0), symbols, selected: -1, errors: 0, moves: 0, hintsUsed: 0 };
}

/** Sceglie una casella; le date dall'inizio e quelle che non esistono non si scelgono. */
export function selectCell(state: SudokuState, index: number): SudokuState {
  return state.fixed[index] === false ? { ...state, selected: index } : state;
}

export function isSudokuWon(state: SudokuState): boolean {
  return state.grid.every((v, i) => v === state.solution[i]);
}

/**
 * Mette `value` (0-3) nella casella scelta, o la svuota con -1. Il valore giusto entra; uno sbagliato non entra e conta un errore.
 * Ogni valore messo o tolto conta una mossa. Senza casella scelta, o con una data dall'inizio, non succede niente.
 */
export function placeValue(state: SudokuState, value: number): SudokuState {
  const i = state.selected;
  if (i < 0 || state.fixed[i]) return state;
  const moves = state.moves + 1;
  if (value === -1) return { ...state, moves, grid: state.grid.map((v, k) => (k === i ? -1 : v)) };
  if (value === state.solution[i]) return { ...state, moves, grid: state.grid.map((v, k) => (k === i ? value : v)) };
  return { ...state, moves, errors: state.errors + 1 };
}

/** Aiuto 💡: riempie una casella sbagliata o vuota, a caso, e toglie la scelta. `null` se non c'è niente da riempire o ne sono già stati usati 3. */
export function hintSudoku(state: SudokuState): SudokuState | null {
  if (state.hintsUsed >= PUZZLE_HINTS) return null;
  const wrong = state.grid.flatMap((v, i) => (v !== state.solution[i] ? [i] : []));
  if (wrong.length === 0) return null;
  const i = wrong[createRng(hashSeed('sudoku-hint', state.seed, state.hintsUsed)).int(wrong.length)];
  return { ...state, selected: -1, hintsUsed: state.hintsUsed + 1, grid: state.grid.map((v, k) => (k === i ? state.solution[i] : v)) };
}

/** Si esce prima di aver messo o tolto un valore e senza vincere: la ✨ torna indietro, come nell'originale. */
export function canRefundSudoku(state: SudokuState): boolean {
  return state.moves === 0 && !isSudokuWon(state);
}

/** Stelle: nessun errore 3, fino a 2 errori 2, altrimenti 1. */
export function sudokuStars(errors: number): Stars {
  return errors === 0 ? 3 : errors <= 2 ? 2 : 1;
}
