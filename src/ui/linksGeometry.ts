import { sizeFor } from './puzzleLayout';

/** Le misure e i colori di Collega le coppie, come nell'originale: `.pgrid`, `.pcell` e le righe di `buildPairs`. */
export const GRID = { gap: 3, pad: 6, radius: 12, shadow: 5, color: '#fff7dd' } as const;
/** La casella: raggio 6, l'anello di 3 sugli animali, il pallino di 18 sul tracciato, l'animale al 92% e il colore del tracciato al 40% (`66`). */
export const CELL = { radius: 6, color: '#fffdf3', ring: 3, dot: 18, art: 0.92, tint: '66' } as const;

/** Il lato di una casella: `Math.min(sizeFor(n, n, 280), Math.floor(340 / n))`. */
export function linksCellSize(n: number, windowWidth: number, windowHeight: number): number {
  return Math.min(sizeFor(n, n, 280, windowWidth, windowHeight), Math.floor(340 / n));
}

/** Il lato del pannello: le caselle, gli intervalli tra loro e il margine. */
export function linksBoardSize(n: number, cell: number): number {
  return n * cell + (n - 1) * GRID.gap + 2 * GRID.pad;
}

/** Il punto in alto a sinistra di una casella dentro il pannello. */
export function linksCellOrigin(index: number, n: number, cell: number): { left: number; top: number } {
  return { left: GRID.pad + (index % n) * (cell + GRID.gap), top: GRID.pad + Math.floor(index / n) * (cell + GRID.gap) };
}

/** La casella sotto il dito, o `-1` sul margine, negli intervalli e fuori dal pannello (come `elementFromPoint` nell'originale). */
export function linksCellAt(x: number, y: number, n: number, cell: number): number {
  const step = cell + GRID.gap;
  const along = (v: number) => {
    const offset = v - GRID.pad;
    const i = Math.floor(offset / step);
    return offset >= 0 && i < n && offset - i * step < cell ? i : -1;
  };
  const column = along(x);
  const row = along(y);
  return column < 0 || row < 0 ? -1 : row * n + column;
}
