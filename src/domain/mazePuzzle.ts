import { createRng, type Rng } from './prng';
import { PUZZLE_HINTS, type PuzzleDifficulty } from './puzzles';
import type { Stars } from './stars';

// Labirinto (`docs/gioco-originale.md`, sezione 8; `buildMaze` nell'originale): un labirinto perfetto, generato con una ricerca in
// profondità, dall'animale in alto a sinistra alla stella in basso a destra. Si va in una casella accanto, se non c'è un muro in
// mezzo. Macchina a stati pura: la schermata chiama `stepMaze` e `hintMaze`.

/** Lato del labirinto per difficoltà: 7, 9 e 11 caselle (riequilibrato). */
export const MAZE_SIZES: Readonly<Record<PuzzleDifficulty, number>> = { easy: 7, medium: 9, hard: 11 };

/** Dopo la stella, prima dell'esito (ms). */
export const MAZE_WIN_DELAY_MS = 350;

/** Stelle: fino a 1,3 volte il percorso più breve 3, fino a 2 volte 2, altrimenti 1. */
export const MAZE_STARS_3_RATIO = 1.3;
export const MAZE_STARS_2_RATIO = 2;

/** L'aiuto 💡 evidenzia le prossime 4 caselle del percorso giusto, per 3 s. */
export const MAZE_HINT_STEPS = 4;
export const MAZE_HINT_MS = 3000;

/** I muri di una casella: `true` se c'è (`t`, `r`, `b` e `l` dell'originale). */
export type MazeWalls = { readonly top: boolean; readonly right: boolean; readonly bottom: boolean; readonly left: boolean };

export type MazeDirection = 'up' | 'left' | 'right' | 'down';

export type MazeState = {
  readonly difficulty: PuzzleDifficulty;
  readonly size: number;
  /** I muri di ogni casella, a righe: la casella `c` sta in colonna `c % size` e riga `⌊c / size⌋`. */
  readonly walls: readonly MazeWalls[];
  /** Il disegno dell'animale che si muove. */
  readonly design: number;
  /** La casella dell'animale. Parte da 0 (in alto a sinistra); la stella è in `size × size − 1`. */
  readonly position: number;
  readonly moves: number;
  /** Le mosse del percorso più breve dall'inizio: serve a dare le stelle. */
  readonly shortest: number;
  readonly hintsUsed: number;
};

/** La casella della stella: l'ultima, in basso a destra. */
export const mazeGoal = (size: number): number => size * size - 1;

type Side = keyof MazeWalls;

/** Scava un labirinto perfetto con Prim casuale: molti più bivi e vicoli ciechi rispetto a una ricerca in profondità. */
export function carveMaze(size: number, rng: Rng): MazeWalls[] {
  const total = size * size;
  const walls = Array.from({ length: total }, () => ({ top: true, right: true, bottom: true, left: true }));
  const inMaze = new Array<boolean>(total).fill(false);
  const frontier: { from: number; to: number; wall: Side; back: Side }[] = [];
  const addEdges = (cell: number) => {
    const x = cell % size;
    const y = Math.floor(cell / size);
    if (y > 0 && !inMaze[cell - size]) frontier.push({ from: cell, to: cell - size, wall: 'top', back: 'bottom' });
    if (y < size - 1 && !inMaze[cell + size]) frontier.push({ from: cell, to: cell + size, wall: 'bottom', back: 'top' });
    if (x > 0 && !inMaze[cell - 1]) frontier.push({ from: cell, to: cell - 1, wall: 'left', back: 'right' });
    if (x < size - 1 && !inMaze[cell + 1]) frontier.push({ from: cell, to: cell + 1, wall: 'right', back: 'left' });
  };
  inMaze[0] = true;
  addEdges(0);
  while (frontier.length > 0) {
    const idx = rng.int(frontier.length);
    const pick = frontier[idx];
    frontier[idx] = frontier[frontier.length - 1];
    frontier.pop();
    if (inMaze[pick.to]) continue;
    walls[pick.from][pick.wall] = false;
    walls[pick.to][pick.back] = false;
    inMaze[pick.to] = true;
    addEdges(pick.to);
  }
  return walls;
}

/** Se dalla casella `from` si può andare in `to`: deve essere accanto (non a capo) e senza un muro in mezzo. */
export function canStep(walls: readonly MazeWalls[], size: number, from: number, to: number): boolean {
  if (from < 0 || from >= walls.length) return false;
  const x = from % size;
  const y = Math.floor(from / size);
  if (to === from - size && y > 0 && !walls[from].top) return true;
  if (to === from + size && y < size - 1 && !walls[from].bottom) return true;
  if (to === from - 1 && x > 0 && !walls[from].left) return true;
  if (to === from + 1 && x < size - 1 && !walls[from].right) return true;
  return false;
}

/** Il percorso più breve da `from` alla stella, caselle comprese (ricerca in ampiezza, come l'originale); vuoto se non si arriva. */
export function shortestPath(walls: readonly MazeWalls[], size: number, from: number): number[] {
  const goal = mazeGoal(size);
  const previous = new Map<number, number>([[from, -1]]);
  const queue = [from];
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    if (cell === goal) break;
    for (const next of [cell - size, cell + size, cell - 1, cell + 1]) {
      if (!previous.has(next) && canStep(walls, size, cell, next)) {
        previous.set(next, cell);
        queue.push(next);
      }
    }
  }
  if (!previous.has(goal)) return [];
  const path: number[] = [];
  for (let cell = goal; cell !== -1; cell = previous.get(cell)!) path.unshift(cell);
  return path;
}

/** Una partita nuova: un animale a caso da `pool` e un labirinto nuovo. Stesso seme, stessa partita. */
export function createMaze(difficulty: PuzzleDifficulty, pool: readonly number[], seed: number): MazeState {
  const rng = createRng(seed);
  const size = MAZE_SIZES[difficulty];
  const design = rng.shuffle([...pool])[0];
  const walls = carveMaze(size, rng);
  return { difficulty, size, walls, design, position: 0, moves: 0, shortest: shortestPath(walls, size, 0).length - 1, hintsUsed: 0 };
}

export function isMazeWon(state: MazeState): boolean {
  return state.position === mazeGoal(state.size);
}

/** La casella dove porta una freccia, senza guardare muri né bordi: le frecce dell'originale vanno a `posizione ± 1` o `± size`. */
export function directionTarget(state: MazeState, direction: MazeDirection): number {
  const delta = { up: -state.size, left: -1, right: 1, down: state.size }[direction];
  return state.position + delta;
}

/** Va nella casella `to` e conta una mossa; se non si può (muro, bordo, non è accanto, è la stessa casella, o si è già alla stella) non succede niente. */
export function stepMaze(state: MazeState, to: number): MazeState {
  if (isMazeWon(state) || !canStep(state.walls, state.size, state.position, to)) return state;
  return { ...state, position: to, moves: state.moves + 1 };
}

/** Stelle: fino a 1,3 volte il percorso più breve 3, fino al doppio 2, altrimenti 1. */
export function mazeStars(moves: number, shortest: number): Stars {
  return moves <= shortest * MAZE_STARS_3_RATIO ? 3 : moves <= shortest * MAZE_STARS_2_RATIO ? 2 : 1;
}

/**
 * Aiuto 💡: le prossime 4 caselle del percorso giusto dalla posizione di adesso. Il labirinto non cambia, la schermata le evidenzia.
 * `null` se ne sono già stati usati 3 o se l'animale è già alla stella (e allora non si consuma).
 */
export function hintMaze(state: MazeState): { state: MazeState; path: number[] } | null {
  if (state.hintsUsed >= PUZZLE_HINTS) return null;
  const path = shortestPath(state.walls, state.size, state.position);
  if (path.length < 2) return null;
  return { state: { ...state, hintsUsed: state.hintsUsed + 1 }, path: path.slice(1, 1 + MAZE_HINT_STEPS) };
}

/** Si esce senza aver fatto nessuna mossa: la ✨ torna indietro, come nell'originale. */
export function canRefundMaze(state: MazeState): boolean {
  return state.moves === 0 && !isMazeWon(state);
}
