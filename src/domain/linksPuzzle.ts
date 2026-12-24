import { createRng, type Rng } from './prng';
import { PUZZLE_HINTS, starsBy, type PuzzleDifficulty } from './puzzles';
import type { Stars } from './stars';

// Collega le coppie (`docs/gioco-originale.md`, sezione 8; `buildLinks` nell'originale): su una griglia si trascina il dito da un animale
// al suo gemello; i tracciati non si incrociano e non passano sugli altri animali. Si vince con tutte le coppie collegate.
// Macchina a stati pura: la schermata chiama `startDrag`, `dragTo`, `endDrag` e `hintLinks`.

/** Lato della griglia e coppie per difficoltà (`n=[4,5,6]`, `k=[3,4,5]`). */
export const LINKS_CONFIG: Readonly<Record<PuzzleDifficulty, { readonly size: number; readonly pairs: number }>> = {
  easy: { size: 4, pairs: 3 },
  medium: { size: 5, pairs: 4 },
  hard: { size: 6, pairs: 5 },
};

/** I colori delle coppie, in ordine. */
export const LINK_COLORS: readonly string[] = ['#ff5a7a', '#4a90e8', '#3fbf5a', '#ffb02e', '#9b6cff', '#2ec4a0'];

/** La generazione prova al massimo 400 tracciati. */
export const LINKS_TRIES = 400;
/** Dopo l'ultima coppia, prima dell'esito (ms). */
export const LINKS_WIN_DELAY_MS = 400;
/** Quanto resta il messaggio dell'aiuto (ms). */
export const LINKS_HINT_MS = 3200;
/** Fino a 1 errore 3 stelle, fino a 4 errori 2, oltre 1. */
export const LINKS_STARS_3_ERRORS = 1;
export const LINKS_STARS_2_ERRORS = 4;

export type LinksState = {
  readonly difficulty: PuzzleDifficulty;
  readonly size: number;
  /** I tracciati della soluzione, uno per coppia: i due estremi sono le caselle degli animali. Possono essere meno di quelli voluti. */
  readonly paths: readonly (readonly number[])[];
  /** L'animale (il disegno) di ogni coppia. */
  readonly designs: readonly number[];
  /** Le caselle tracciate da ogni coppia, dalla partenza; quella in corso di trascinamento compresa. */
  readonly drawn: readonly (readonly number[])[];
  readonly connected: readonly boolean[];
  /** La coppia che si sta trascinando, `null` se il dito è alzato. */
  readonly dragging: number | null;
  readonly errors: number;
  /** I trascinamenti cominciati (`puz.moves`): con zero l'uscita rende la ✨. */
  readonly moves: number;
  readonly hintsUsed: number;
};

/** Le caselle accanto, nell'ordine dell'originale: sopra, sotto, sinistra, destra. */
function neighbors(cell: number, n: number): number[] {
  const x = cell % n;
  const y = Math.floor(cell / n);
  const out: number[] = [];
  if (y > 0) out.push(cell - n);
  if (y < n - 1) out.push(cell + n);
  if (x > 0) out.push(cell - 1);
  if (x < n - 1) out.push(cell + 1);
  return out;
}

const distance = (a: number, b: number, n: number) => Math.abs((a % n) - (b % n)) + Math.abs(Math.floor(a / n) - Math.floor(b / n));

/** I tracciati della soluzione: cammini a caso su caselle libere, di almeno 3 caselle e con gli estremi non accanto. */
export function generateLinks(n: number, pairs: number, rng: Rng): number[][] {
  const used = new Set<number>();
  const paths: number[][] = [];
  for (let tries = 0; paths.length < pairs && tries < LINKS_TRIES; tries++) {
    const free = Array.from({ length: n * n }, (_, i) => i).filter((i) => !used.has(i));
    if (!free.length) break;
    const path = [free[rng.int(free.length)]];
    const length = 3 + rng.int(n > 4 ? 5 : 3);
    while (path.length < length) {
      const next = neighbors(path[path.length - 1], n).filter((i) => !used.has(i) && !path.includes(i));
      if (!next.length) break;
      path.push(next[rng.int(next.length)]);
    }
    if (path.length >= 3 && distance(path[0], path[path.length - 1], n) >= 2) {
      paths.push(path);
      path.forEach((c) => used.add(c));
    }
  }
  return paths;
}

/** Una partita nuova: i tracciati della soluzione e un animale per coppia, sorteggiati come in `buildLinks`. */
export function createLinks(difficulty: PuzzleDifficulty, pool: readonly number[], seed: number): LinksState {
  const { size, pairs } = LINKS_CONFIG[difficulty];
  if (pool.length < pairs) throw new RangeError(`servono almeno ${pairs} animali, ce ne sono ${pool.length}`);
  const rng = createRng(seed);
  const designs = rng.shuffle([...pool]).slice(0, pairs);
  const paths = generateLinks(size, pairs, rng);
  return { difficulty, size, paths, designs, drawn: paths.map(() => []), connected: paths.map(() => false), dragging: null, errors: 0, moves: 0, hintsUsed: 0 };
}

/** La coppia che ha un animale in quella casella, o `undefined`. */
export function endAt(state: LinksState, cell: number): number | undefined {
  const pair = state.paths.findIndex((p) => p[0] === cell || p[p.length - 1] === cell);
  return pair < 0 ? undefined : pair;
}

/** La coppia il cui tracciato passa per la casella, o `undefined`. */
export function ownerOf(state: LinksState, cell: number): number | undefined {
  const pair = state.drawn.findIndex((d) => d.includes(cell));
  return pair < 0 ? undefined : pair;
}

export function connectedCount(state: LinksState): number {
  return state.connected.filter(Boolean).length;
}

export function isLinksWon(state: LinksState): boolean {
  return state.paths.length > 0 && state.connected.every(Boolean);
}

const replace = <T>(list: readonly T[], index: number, value: T): T[] => list.map((item, i) => (i === index ? value : item));

/** Il dito tocca una casella: su un animale comincia il suo tracciato, cancellando quello di prima; altrove non fa niente. */
export function startDrag(state: LinksState, cell: number): LinksState {
  if (state.dragging !== null || isLinksWon(state)) return state;
  const pair = endAt(state, cell);
  if (pair === undefined) return state;
  return { ...state, dragging: pair, drawn: replace(state.drawn, pair, [cell]), connected: replace(state.connected, pair, false), moves: state.moves + 1 };
}

/**
 * Il dito arriva su una casella mentre trascina: tornando sulla casella di prima il tracciato si accorcia; altrimenti si allunga solo
 * di una casella accanto, libera e senza l'animale di un'altra coppia.
 */
export function dragTo(state: LinksState, cell: number): LinksState {
  if (state.dragging === null || cell < 0 || cell >= state.size * state.size) return state;
  const pair = state.dragging;
  const path = state.drawn[pair];
  const last = path[path.length - 1];
  if (cell === last) return state;
  if (path.length > 1 && cell === path[path.length - 2]) return { ...state, drawn: replace(state.drawn, pair, path.slice(0, -1)) };
  const end = endAt(state, cell);
  if (distance(cell, last, state.size) !== 1 || ownerOf(state, cell) !== undefined || (end !== undefined && end !== pair)) return state;
  return { ...state, drawn: replace(state.drawn, pair, [...path, cell]) };
}

/**
 * Il dito si alza: la coppia è collegata se il tracciato finisce sull'altro suo animale; altrimenti si cancella e conta un errore,
 * anche toccando soltanto un animale senza trascinare.
 */
export function endDrag(state: LinksState): { state: LinksState; outcome: 'connected' | 'broken' | 'none' } {
  const pair = state.dragging;
  if (pair === null) return { state, outcome: 'none' };
  const path = state.drawn[pair];
  const last = path[path.length - 1];
  const done = path.length > 1 && endAt(state, last) === pair && last !== path[0];
  if (done) return { state: { ...state, dragging: null, connected: replace(state.connected, pair, true) }, outcome: 'connected' };
  return { state: { ...state, dragging: null, drawn: replace(state.drawn, pair, []), errors: state.errors + 1 }, outcome: 'broken' };
}

/**
 * L'aiuto collega la prima coppia non collegata con il tracciato della soluzione, cancellando quelli che passano di lì (senza contare
 * errori). Un trascinamento in corso si annulla. `null` senza aiuti o a partita vinta.
 */
export function hintLinks(state: LinksState): LinksState | null {
  if (state.hintsUsed >= PUZZLE_HINTS || isLinksWon(state)) return null;
  const pair = state.connected.findIndex((c) => !c);
  const solution = state.paths[pair];
  let drawn = state.dragging === null ? [...state.drawn] : replace(state.drawn, state.dragging, []);
  let connected = [...state.connected];
  drawn.forEach((path, other) => {
    if (other !== pair && path.some((c) => solution.includes(c))) {
      drawn = replace(drawn, other, []);
      connected = replace(connected, other, false);
    }
  });
  return { ...state, dragging: null, drawn: replace(drawn, pair, solution), connected: replace(connected, pair, true), hintsUsed: state.hintsUsed + 1 };
}

/** `starsBy(puz.errors, 1, 4)`. */
export function linksStars(state: LinksState): Stars {
  return starsBy(state.errors, LINKS_STARS_3_ERRORS, LINKS_STARS_2_ERRORS);
}

/** Uscire adesso rende la ✨: nessun trascinamento cominciato (un aiuto non conta) e partita non finita. */
export function canRefundLinks(state: LinksState): boolean {
  return state.moves === 0 && !isLinksWon(state);
}
