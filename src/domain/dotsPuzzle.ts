import { createRng } from './prng';
import { PUZZLE_HINTS, starsBy, type PuzzleDifficulty } from './puzzles';
import type { Stars } from './stars';

// Unisci i puntini (`docs/gioco-originale.md`, sezione 8; `dotShape` e `buildDots` nell'originale): si toccano i punti in ordine da 1 a N;
// alla fine il contorno si chiude, si riempie e compare un disegno. Macchina a stati pura: la schermata chiama `tapDot` e `hintDot`.

export type DotShape = 'star' | 'heart' | 'flower';
export type DotPoint = readonly [x: number, y: number];

/** Forma e punti per difficoltà (`['star','heart','flower']`, `[14,20,22]`). */
export const DOTS_CONFIG: Readonly<Record<PuzzleDifficulty, { readonly shape: DotShape; readonly dots: number }>> = {
  easy: { shape: 'star', dots: 14 },
  medium: { shape: 'heart', dots: 20 },
  hard: { shape: 'flower', dots: 22 },
};

/** Il riquadro del disegno è 320 × 320, con 30 di margine attorno ai punti (`S`). */
export const DOTS_VIEW = 320;
export const DOTS_MARGIN = 30;
/** Il disegno che compare: la tessera stella, o il n. 98 del catalogo per il fiore; per il cuore un animale a caso. */
export const STAR_REVEAL_DESIGN = 26;
export const FLOWER_REVEAL_DESIGN = 98;

/** Dopo l'ultimo punto, prima dell'esito (ms): il tempo di guardare il disegno. */
export const DOTS_WIN_DELAY_MS = 1400;
/** L'aiuto cerchia di rosso il punto successivo per 2,6 s; il suo messaggio resta 3,2 s. */
export const DOTS_HINT_MS = 2600;
export const DOTS_MESSAGE_MS = 3200;

/** I punti della forma in un quadrato 0-1, equidistanti lungo il contorno (la stella: le 14 punte e rientranze). */
export function dotShape(shape: DotShape, count: number): DotPoint[] {
  const normalize = (points: DotPoint[]): DotPoint[] => {
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const scale = Math.max(x1 - x0, y1 - y0);
    return points.map((p) => [(p[0] - x0) / scale + (1 - (x1 - x0) / scale) / 2, (p[1] - y0) / scale + (1 - (y1 - y0) / scale) / 2]);
  };
  if (shape === 'star') {
    return normalize(
      Array.from({ length: 14 }, (_, i): DotPoint => {
        const t = -Math.PI / 2 + (i * Math.PI) / 7;
        const r = i % 2 === 0 ? 1 : 0.5;
        return [r * Math.cos(t), r * Math.sin(t)];
      }),
    );
  }
  const samples = 2400;
  const dense = Array.from({ length: samples + 1 }, (_, i): DotPoint => {
    if (shape === 'heart') {
      const t = Math.PI + (i / samples) * 2 * Math.PI;
      return [16 * Math.pow(Math.sin(t), 3), -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))];
    }
    const t = (i / samples) * 2 * Math.PI;
    const r = 1 + 0.36 * Math.cos(6 * t); // fiore a 6 petali
    return [r * Math.cos(t - Math.PI / 2), r * Math.sin(t - Math.PI / 2)];
  });
  const length = [0];
  for (let i = 1; i <= samples; i++) length.push(length[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
  const points: DotPoint[] = [];
  for (let i = 0, k = 0; i < count; i++) {
    const target = (length[samples] * i) / count;
    while (k < samples && length[k] < target) k++;
    points.push(dense[k]);
  }
  return normalize(points);
}

/** La distanza più piccola tra due punti. */
export function minSpacing(points: readonly DotPoint[]): number {
  let min = Infinity;
  points.forEach((a, i) => points.slice(i + 1).forEach((b) => (min = Math.min(min, Math.hypot(a[0] - b[0], a[1] - b[1])))));
  return min;
}

export type DotsState = {
  readonly difficulty: PuzzleDifficulty;
  readonly shape: DotShape;
  /** I punti nel riquadro 320 × 320, nell'ordine in cui si toccano. */
  readonly points: readonly DotPoint[];
  /** Il raggio dei puntini nel riquadro: tra 9 e 15, secondo quanto sono vicini. */
  readonly radius: number;
  /** Il disegno che compare alla fine. */
  readonly design: number;
  /** Quanti punti sono stati toccati in ordine (`puz.next`, uguale alle mosse). */
  readonly next: number;
  readonly errors: number;
  readonly hintsUsed: number;
};

/** Una partita nuova. Il caso c'è solo per l'animale del cuore. */
export function createDots(difficulty: PuzzleDifficulty, pool: readonly number[], seed: number): DotsState {
  const { shape, dots } = DOTS_CONFIG[difficulty];
  const inner = DOTS_VIEW - 2 * DOTS_MARGIN;
  const points = dotShape(shape, dots).map(([x, y]): DotPoint => [DOTS_MARGIN + x * inner, DOTS_MARGIN + y * inner]);
  const radius = Math.max(9, Math.min(15, minSpacing(points) / 2 - 3));
  const design = shape === 'star' ? STAR_REVEAL_DESIGN : shape === 'flower' ? FLOWER_REVEAL_DESIGN : createRng(seed).shuffle([...pool])[0];
  return { difficulty, shape, points, radius, design, next: 0, errors: 0, hintsUsed: 0 };
}

export function isDotsWon(state: DotsState): boolean {
  return state.next === state.points.length;
}

export type DotTap = 'right' | 'wrong' | 'ignored';

/** Il tocco su un punto: quello giusto avanza; ogni altro, anche già unito, conta un errore. A partita vinta non fa niente. */
export function tapDot(state: DotsState, index: number): { state: DotsState; outcome: DotTap } {
  if (isDotsWon(state)) return { state, outcome: 'ignored' };
  return index === state.next ? { state: { ...state, next: state.next + 1 }, outcome: 'right' } : { state: { ...state, errors: state.errors + 1 }, outcome: 'wrong' };
}

/** L'aiuto: il punto successivo. `null` senza aiuti o a partita vinta. */
export function hintDot(state: DotsState): { state: DotsState; dot: number } | null {
  if (state.hintsUsed >= PUZZLE_HINTS || isDotsWon(state)) return null;
  return { state: { ...state, hintsUsed: state.hintsUsed + 1 }, dot: state.next };
}

/** `starsBy(puz.errors, 0, 3)`. */
export function dotsStars(state: DotsState): Stars {
  return starsBy(state.errors, 0, 3);
}

/** Uscire adesso rende la ✨: nessun punto unito (i tocchi sbagliati e l'aiuto non sono mosse). */
export function canRefundDots(state: DotsState): boolean {
  return state.next === 0;
}
