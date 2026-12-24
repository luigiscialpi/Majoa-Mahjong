import { sizeFor } from './puzzleLayout';

/** Misure e colori di Cerca parole, letti dal CSS dell'originale (`.wgrid`, `.wcell`, `.wlist`). */
export const GRID = { gap: 3, pad: 6, radius: 12, shadow: 5, color: '#fff7dd' } as const;
export const CELL = {
  radius: 6,
  color: '#fffdf3',
  selected: '#ffd9a0',
  found: '#9be37a',
  text: '#222222',
  fontSize: 18,
} as const;
export const WORD_LIST = { gap: 8, maxWidth: 380, color: '#ffffff' } as const;

/** Lato di una casella: `Math.min(sizeFor(n, n + 1.5, 280), Math.floor(340 / n))` (`buildWords`, riga 3113). */
export function wordSearchCellSize(n: number, windowWidth: number, windowHeight: number): number {
  return Math.min(sizeFor(n, n + 1.5, 280, windowWidth, windowHeight), Math.floor(340 / n));
}

/** Lato del pannello della griglia: caselle, intervalli e margini. */
export function wordSearchBoardSize(n: number, cell: number): number {
  return n * cell + (n - 1) * GRID.gap + 2 * GRID.pad;
}

/** Posizione in alto a sinistra della casella dentro il pannello. */
export function wordSearchCellOrigin(index: number, n: number, cell: number): { left: number; top: number } {
  return {
    left: GRID.pad + (index % n) * (cell + GRID.gap),
    top: GRID.pad + Math.floor(index / n) * (cell + GRID.gap),
  };
}
