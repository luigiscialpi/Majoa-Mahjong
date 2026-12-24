import { createRng, type Rng } from './prng';
import { PUZZLE_HINTS, type PuzzleDifficulty } from './puzzles';
import type { Stars } from './stars';

// Smista i barattoli (`docs/gioco-originale.md`, sezione 8; `buildJars` e `jarsSolve` nell'originale): si sposta l'animale in cima a
// un barattolo su un altro, vuoto o con lo stesso animale in cima e con posto; si vince con ogni barattolo vuoto o con 4 animali uguali.
// Macchina a stati pura: la schermata chiama `tapJar`, `undoJar` e `hintJars`.

/** Specie, mosse del rimescolamento e soglia minima di soluzione (`minPar`) per difficoltà; i barattoli sono le specie più 2 vuoti. */
export const JARS_CONFIG: Readonly<Record<PuzzleDifficulty, { readonly kinds: number; readonly scramble: number; readonly minPar: number }>> = {
  easy: { kinds: 4, scramble: 40, minPar: 8 },
  medium: { kinds: 5, scramble: 90, minPar: 14 },
  hard: { kinds: 7, scramble: 160, minPar: 22 },
};

/** Quanti animali ci stanno in un barattolo (`cap`) e quanti ce ne sono di ogni specie. */
export const JAR_CAPACITY = 5;
export const JAR_FILL = 4;
/** Il rimescolamento prova al massimo 6000 mosse; si rigenera finché ci sono 3 mosse possibili su animali uguali, al più 80 volte. */
export const SCRAMBLE_TRIES = 6000;
export const SCRAMBLE_ATTEMPTS = 80;
export const MIN_MOVES_ONTO = 3;
/** Stelle: fino a 1,3 volte le mosse di riferimento 3, fino a 2,2 volte 2, oltre 1 (i fattori dell'originale). */
export const STARS_3_FACTOR = 1.3;
export const STARS_2_FACTOR = 2.2;
/** Dopo l'ultima mossa, prima dell'esito (ms). */
export const JARS_WIN_DELAY_MS = 400;
/** L'aiuto fa lampeggiare i due barattoli per 3,2 s e il suo messaggio resta altrettanto. */
export const JARS_HINT_MS = 3200;
/** Quanto restano i messaggi «scegli il barattolo» e «barattolo vuoto» (ms) e quelli degli errori. */
export const JARS_PICK_MS = 2200;
export const JARS_ERROR_MS = 2600;
/** La ricerca dell'aiuto si ferma dopo 60000 stati. */
export const SOLVER_NODE_LIMIT = 60000;

export type Jars = readonly (readonly number[])[];
/** Una mossa: dal barattolo `from` al barattolo `to` (indici da 0). */
export type JarMove = readonly [from: number, to: number];

export type JarsState = {
  readonly difficulty: PuzzleDifficulty;
  readonly kinds: number;
  /** L'animale (il disegno) di ogni specie. */
  readonly designs: readonly number[];
  readonly jars: Jars;
  /**
   * Il riferimento delle stelle: le mosse della soluzione che il solutore trova all'inizio (non è detto che sia la più corta).
   * L'originale usa le mosse del rimescolamento, che però mescola poco: la soluzione ne richiede molte meno.
   */
  readonly par: number;
  /** Il barattolo scelto, che si alza; `null` se nessuno. */
  readonly selected: number | null;
  readonly moves: number;
  /** Le mosse fatte, per annullarle; annullare non toglie dalle `moves`. */
  readonly history: readonly JarMove[];
  readonly hintsUsed: number;
};

const solvedJar = (jar: readonly number[]) => jar.length === 0 || (jar.length === JAR_FILL && jar.every((x) => x === jar[0]));

/** Le mosse possibili su un barattolo con già degli animali, e con la stessa specie in cima (`movesOnto`). */
export function movesOnto(jars: Jars): number {
  let n = 0;
  jars.forEach((a, ai) => {
    if (!a.length) return;
    jars.forEach((b, bi) => {
      if (ai !== bi && b.length && b.length < JAR_CAPACITY && b[b.length - 1] === a[a.length - 1]) n++;
    });
  });
  return n;
}

function scramble(kinds: number, want: number, rng: Rng): { jars: number[][]; moves: number } {
  const count = kinds + 2;
  let jars: number[][] = [];
  let moves = 0;
  let attempt = 0;
  do {
    jars = Array.from({ length: count }, (_, i) => (i < kinds ? Array<number>(JAR_FILL).fill(i) : []));
    moves = 0;
    let tries = 0;
    let lastFrom = -1;
    let lastTo = -1;
    while (moves < want && tries++ < SCRAMBLE_TRIES) {
      const b = rng.int(count);
      const a = rng.int(count);
      if (a === b || !jars[b].length || jars[a].length >= JAR_CAPACITY) continue;
      if (b === lastTo && a === lastFrom) continue;
      const from = jars[b];
      // solo un animale che ci rientra con le regole del gioco: l'unico del barattolo o con lo stesso sotto
      if (!(from.length === 1 || from[from.length - 1] === from[from.length - 2])) continue;
      jars[a].push(from.pop()!);
      lastFrom = b;
      lastTo = a;
      moves++;
    }
    attempt++;
  } while (movesOnto(jars) < MIN_MOVES_ONTO && attempt < SCRAMBLE_ATTEMPTS);
  return { jars, moves };
}

/** Una partita nuova: le specie sono animali sorteggiati dal `pool`; ripete il rimescolamento finché la soluzione è almeno `minPar` mosse. */
export function createJars(difficulty: PuzzleDifficulty, pool: readonly number[], seed: number, limit = SOLVER_NODE_LIMIT): JarsState {
  const { kinds, scramble: want, minPar } = JARS_CONFIG[difficulty];
  if (pool.length < kinds) throw new RangeError(`servono almeno ${kinds} animali, ce ne sono ${pool.length}`);
  const rng = createRng(seed);
  const designs = rng.shuffle([...pool]).slice(0, kinds);
  const attempts = limit > 0 ? 12 : 1;
  let best = { jars: [] as number[][], par: 0 };
  for (let i = 0; i < attempts; i++) {
    const { jars, moves } = scramble(kinds, want, rng);
    const found = limit > 0 ? (searchJars(jars, limit)?.length ?? 0) : 0;
    const par = found || moves;
    if (par > best.par) best = { jars, par };
    if (found >= minPar) break;
  }
  return { difficulty, kinds, designs, jars: best.jars, par: best.par, selected: null, moves: 0, history: [], hintsUsed: 0 };
}

export function isJarsWon(state: JarsState): boolean {
  return state.jars.every(solvedJar);
}

export type JarTap = 'picked' | 'empty' | 'cancelled' | 'full' | 'different' | 'moved';

/**
 * Un tocco su un barattolo. Il primo sceglie quello da cui prendere (uno vuoto non si sceglie); il secondo sposta l'animale in cima,
 * se ci sta e se il barattolo è vuoto o ha lo stesso animale in cima; in ogni caso la scelta finisce, anche toccando lo stesso
 * barattolo (che non fa niente). `outcome` dice cosa è successo, per il suono e il messaggio.
 */
export function tapJar(state: JarsState, jar: number): { state: JarsState; outcome: JarTap } {
  if (jar < 0 || jar >= state.jars.length) return { state, outcome: 'cancelled' };
  if (state.selected === null) {
    return state.jars[jar].length ? { state: { ...state, selected: jar }, outcome: 'picked' } : { state, outcome: 'empty' };
  }
  const from = state.selected;
  const cleared = { ...state, selected: null };
  if (from === jar) return { state: cleared, outcome: 'cancelled' };
  const source = state.jars[from];
  const target = state.jars[jar];
  // L'originale qui spostava un valore inesistente: succede se si sceglie un barattolo e si annulla la mossa che ne aveva messo l'unico animale
  if (!source.length) return { state: cleared, outcome: 'empty' };
  if (target.length >= JAR_CAPACITY) return { state: cleared, outcome: 'full' };
  if (target.length && target[target.length - 1] !== source[source.length - 1]) return { state: cleared, outcome: 'different' };
  return { state: { ...cleared, jars: moveOne(state.jars, from, jar), history: [...state.history, [from, jar]], moves: state.moves + 1 }, outcome: 'moved' };
}

function moveOne(jars: Jars, from: number, to: number): Jars {
  const next = jars.map((j) => [...j]);
  next[to].push(next[from].pop()!);
  return next;
}

/** Annulla l'ultima mossa; le `moves` restano come sono (così annullare costa stelle) e la scelta non cambia. Senza mosse non fa niente. */
export function undoJar(state: JarsState): JarsState {
  const last = state.history[state.history.length - 1];
  if (!last) return state;
  return { ...state, jars: moveOne(state.jars, last[1], last[0]), history: state.history.slice(0, -1) };
}

type Node = { st: number[][]; g: number; f: number; first: JarMove | null };

/**
 * La ricerca di `jarsSolve` (a costo minimo, con l'euristica pesata 2): la prima mossa della soluzione trovata (`null` se è già
 * risolto) e quante mosse è lunga; `null` se in 60000 stati non ne trova. L'euristica, le mosse escluse e lo scambio nell'heap
 * sono quelli dell'originale, così la soluzione è la stessa.
 */
export function searchJars(jars: Jars, limit = SOLVER_NODE_LIMIT): { first: JarMove | null; length: number } | null {
  const heap: Node[] = [];
  const seen = new Set<string>();
  const key = (st: readonly (readonly number[])[]) => st.map((j) => j.join('')).join('|');
  const heuristic = (st: readonly (readonly number[])[]) => {
    let h = 0;
    const where = new Map<number, Set<number>>();
    st.forEach((j, ji) =>
      j.forEach((x, pos) => {
        if (pos > 0 && x !== j[0]) h++;
        const jarsWith = where.get(x) ?? new Set<number>();
        jarsWith.add(ji);
        where.set(x, jarsWith);
      }),
    );
    where.forEach((jarsWith) => {
      h += jarsWith.size - 1;
    });
    return h;
  };
  const push = (n: Node) => {
    heap.push(n);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p].f <= heap[i].f) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const pop = (): Node => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < heap.length && heap[l].f < heap[m].f) m = l;
        if (r < heap.length && heap[r].f < heap[m].f) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };

  const start = jars.map((j) => [...j]);
  seen.add(key(start));
  push({ st: start, g: 0, f: 2 * heuristic(start), first: null });
  let nodes = 0;
  while (heap.length && nodes++ < limit) {
    const n = pop();
    const st = n.st;
    if (st.every(solvedJar)) return { first: n.first, length: n.g };
    for (let a = 0; a < st.length; a++) {
      if (!st[a].length) continue;
      const top = st[a][st[a].length - 1];
      for (let b = 0; b < st.length; b++) {
        if (a === b || st[b].length >= JAR_CAPACITY) continue;
        if (st[b].length && st[b][st[b].length - 1] !== top) continue;
        if (st[a].length === 1 && !st[b].length) continue;
        const ns = st.map((j) => [...j]);
        ns[b].push(ns[a].pop()!);
        const k = key(ns);
        if (seen.has(k)) continue;
        seen.add(k);
        push({ st: ns, g: n.g + 1, f: n.g + 1 + 2 * heuristic(ns), first: n.first ?? [a, b] });
      }
    }
  }
  return null;
}

/** La prima mossa della soluzione di `searchJars`, come `jarsSolve`: `[]` se è già risolto, `null` se non ne trova. */
export function solveJars(jars: Jars, limit = SOLVER_NODE_LIMIT): JarMove | readonly [] | null {
  const found = searchJars(jars, limit);
  return found ? (found.first ?? []) : null;
}

/**
 * L'aiuto: consuma un aiuto e dà la prima mossa della soluzione trovata, o `null` come mossa se da qui non ne trova («usa Annulla»,
 * come l'originale). `null` senza aiuti o a partita vinta.
 */
export function hintJars(state: JarsState): { state: JarsState; move: JarMove | null } | null {
  if (state.hintsUsed >= PUZZLE_HINTS || isJarsWon(state)) return null;
  const solution = solveJars(state.jars);
  return { state: { ...state, hintsUsed: state.hintsUsed + 1 }, move: solution && solution.length === 2 ? [solution[0], solution[1]] : null };
}

/** Fino a 1,3 volte le mosse di riferimento (`par`) 3 stelle, fino a 2,2 volte 2, oltre 1: i fattori dell'originale. */
export function jarsStars(state: JarsState): Stars {
  return state.moves <= state.par * STARS_3_FACTOR ? 3 : state.moves <= state.par * STARS_2_FACTOR ? 2 : 1;
}

/** Uscire adesso rende la ✨: nessuna mossa fatta (scegliere un barattolo, annullare o un aiuto non contano) e partita non finita. */
export function canRefundJars(state: JarsState): boolean {
  return state.moves === 0 && !isJarsWon(state);
}
