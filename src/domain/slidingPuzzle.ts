import { createRng, type Rng } from './prng';
import { PUZZLE_HINTS, type PuzzleDifficulty } from './puzzles';
import type { Stars } from './stars';

// Puzzle scorrevole (`docs/gioco-originale.md`, sezione 8; `buildSlide` nell'originale): i pezzi di un animale, numerati, da
// rimettere in ordine facendoli scorrere nella casella vuota. La tavola si mescola con mosse a caso a partire dalla soluzione,
// quindi si può sempre risolvere. Macchina a stati pura: la schermata chiama `moveSliding` e `hintSliding`.

/** Colonne e righe per difficoltà: 3×3, 4×4 e 5×5. */
export const SLIDING_LAYOUTS: Readonly<Record<PuzzleDifficulty, { columns: number; rows: number }>> = {
  easy: { columns: 3, rows: 3 },
  medium: { columns: 4, rows: 4 },
  hard: { columns: 5, rows: 5 },
};

/** Mosse a caso del mescolamento: 70, 150 e 260. Servono anche a dare le stelle. */
export const SLIDING_SHUFFLE_STEPS: Readonly<Record<PuzzleDifficulty, number>> = { easy: 70, medium: 150, hard: 260 };

/** Dopo l'ultimo pezzo, prima dell'esito (ms). */
export const SLIDING_WIN_DELAY_MS = 350;

export type SlidingState = {
  readonly difficulty: PuzzleDifficulty;
  readonly columns: number;
  readonly rows: number;
  /** Il disegno dell'animale da ricomporre. */
  readonly design: number;
  /** Il pezzo in ogni casella: il pezzo `v` va nella casella `v`; l'ultimo pezzo (`columns × rows − 1`) è la casella vuota. */
  readonly board: readonly number[];
  /** Le caselle da toccare, in ordine, per tornare al disegno finito dal punto di partenza (la storia del mescolamento a rovescio). */
  readonly solution: readonly number[];
  readonly moves: number;
  readonly hintsUsed: number;
};

/** L'indice del pezzo che fa da casella vuota. */
export const slidingBlank = (state: SlidingState): number => state.columns * state.rows - 1;

/** Parte dalla tavola finita e sposta la casella vuota di `steps` passi a caso, senza tornare subito indietro (`buildSlide`). */
function shuffleBoard(columns: number, rows: number, steps: number, rng: Rng): { board: number[]; solution: number[] } {
  const total = columns * rows;
  const board = Array.from({ length: total }, (_, i) => i);
  const history: number[] = [];
  let blank = total - 1;
  let last = -1;
  for (let i = 0; i < steps; i++) {
    const r0 = Math.floor(blank / columns);
    const c0 = blank % columns;
    const neighbors: number[] = [];
    if (r0 > 0) neighbors.push(blank - columns);
    if (r0 < rows - 1) neighbors.push(blank + columns);
    if (c0 > 0) neighbors.push(blank - 1);
    if (c0 < columns - 1) neighbors.push(blank + 1);
    const options = neighbors.filter((cell) => cell !== last);
    const next = options[rng.int(options.length)];
    board[blank] = board[next];
    board[next] = total - 1;
    last = blank;
    history.push(blank);
    blank = next;
  }
  return { board, solution: history.reverse() };
}

/** Una partita nuova: un animale a caso da `pool` e la tavola mescolata. Stesso seme, stessa partita. */
export function createSliding(difficulty: PuzzleDifficulty, pool: readonly number[], seed: number): SlidingState {
  const rng = createRng(seed);
  const { columns, rows } = SLIDING_LAYOUTS[difficulty];
  const design = rng.shuffle([...pool])[0];
  const { board, solution } = shuffleBoard(columns, rows, SLIDING_SHUFFLE_STEPS[difficulty], rng);
  return { difficulty, columns, rows, design, board, solution, moves: 0, hintsUsed: 0 };
}

export function isSlidingWon(state: SlidingState): boolean {
  return state.board.every((piece, cell) => piece === cell);
}

/** Se la casella `cell` è accanto a quella vuota (in orizzontale o in verticale). */
export function isNextToBlank(state: SlidingState, cell: number): boolean {
  const blankCell = state.board.indexOf(slidingBlank(state));
  if (cell < 0 || cell >= state.board.length) return false;
  const distance = Math.abs(Math.floor(blankCell / state.columns) - Math.floor(cell / state.columns)) + Math.abs((blankCell % state.columns) - (cell % state.columns));
  return distance === 1;
}

/** Fa scorrere il pezzo della casella `cell` nella casella vuota e conta una mossa; se non è accanto al vuoto non succede niente. */
export function moveSliding(state: SlidingState, cell: number): SlidingState {
  if (!isNextToBlank(state, cell)) return state;
  const blankCell = state.board.indexOf(slidingBlank(state));
  const board = state.board.slice();
  board[blankCell] = board[cell];
  board[cell] = slidingBlank(state);
  return { ...state, board, moves: state.moves + 1 };
}

/**
 * Aiuto 💡: il primo pezzo non ancora al suo posto e dove si trova adesso. La tavola non cambia, la schermata li evidenzia;
 * il pezzo `piece` va nella casella `to`. `null` se ne sono già stati usati 3 o se è tutto a posto.
 */
export function hintSliding(state: SlidingState): { state: SlidingState; piece: number; from: number; to: number } | null {
  if (state.hintsUsed >= PUZZLE_HINTS) return null;
  // il vuoto è l'ultimo pezzo: si arriva a lui solo se tutti gli altri sono a posto, e allora è a posto anche lui
  const piece = state.board.findIndex((_, expected) => state.board.indexOf(expected) !== expected);
  if (piece < 0) return null;
  return { state: { ...state, hintsUsed: state.hintsUsed + 1 }, piece, from: state.board.indexOf(piece), to: piece };
}

/** Si esce senza aver fatto nessuna mossa e senza vincere: la ✨ torna indietro, come nell'originale. */
export function canRefundSliding(state: SlidingState): boolean {
  return state.moves === 0 && !isSlidingWon(state);
}

/** Stelle: fino al 60% dei passi del mescolamento 3, fino al 120% 2, altrimenti 1. */
export function slidingStars(moves: number, shuffleSteps: number): Stars {
  return moves <= shuffleSteps * 0.6 ? 3 : moves <= shuffleSteps * 1.2 ? 2 : 1;
}
