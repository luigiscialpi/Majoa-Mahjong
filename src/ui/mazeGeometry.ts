/** Le misure e i colori del Labirinto, come nell'originale: `.mz`, `.mzc`, `.goal`, `.here`, `.hintA`, `.dpad` e le righe di `buildMaze`. */
export const WALL = 3;
export const WALL_COLOR = '#6b4a2a';
export const MAZE_COLORS = { panel: '#fff7dd', cell: '#fffdf3', goal: '#fff3b0', here: '#ffe7c2', hint: '#ffe27a' } as const;
export const PANEL_PAD = 6;
export const PANEL_RADIUS = 10;
export const PANEL_SHADOW = 5;
/** L'animale occupa l'84% di ciò che resta della casella tolti i muri; la stella è un testo di 22. */
export const PLAYER_SCALE = 0.84;
export const GOAL_SIZE = 22;
/** L'anello delle caselle dell'aiuto: 4 di spessore, a 2 dal bordo della casella (i muri contano). */
export const HINT_WIDTH = 4;
export const HINT_INSET = 2;
/** Le frecce `.dpad button`: 60 × 50, intervallo 8, raggio 12, simbolo di 24 e ombra piena di 4. */
export const ARROW = { width: 60, height: 50, gap: 8, radius: 12, size: 24, shadow: 4 } as const;

/** Il lato di una casella (`sizeFor(n, n, 330)` e `⌊340 / n⌋`): il labirinto sta nello schermo, mai sotto 34, e non oltre 340 in tutto. */
export function mazeCellSize(n: number, windowWidth: number, windowHeight: number): number {
  const availableWidth = Math.min(windowWidth - 28, 380);
  const availableHeight = windowHeight - 330;
  const fitted = Math.max(34, Math.floor(Math.min(availableWidth / n, availableHeight / n)));
  return Math.min(fitted, Math.floor(340 / n));
}

/** Il pannello di cartone: le caselle più il margine di 6 per lato. */
export function mazePanelSize(n: number, cell: number): number {
  return n * cell + 2 * PANEL_PAD;
}

/** Il lato dell'animale dentro la sua casella. */
export function playerSize(cell: number): number {
  return Math.round((cell - 2 * WALL) * PLAYER_SCALE);
}

/** Dove sta l'anello dell'aiuto rispetto al bordo interno della casella: a `HINT_INSET` dal bordo esterno, quindi sotto il muro. */
export const HINT_RING_OFFSET = HINT_INSET - WALL;
