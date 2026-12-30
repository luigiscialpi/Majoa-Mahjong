import { DOTS_VIEW, type DotPoint } from '../domain/dotsPuzzle';

/** Le misure e i colori di Unisci i puntini, come nell'originale: `.dotsvg` e il disegno SVG di `buildDots`. */
export const PANEL = { color: '#fff7dd', radius: 16, shadow: 5, share: 0.92, maxWidth: 360 } as const;
/** Il puntino: bianco, arancio se è il prossimo, verde se unito; l'aiuto lo cerchia di rosso. Le misure sono nel riquadro 320. */
export const DOT = { fill: '#fff', next: '#ffb02e', done: '#7be07b', ink: '#3a2a3d', stroke: 2.4, textScale: 1.05, hint: '#e5484d', hintStroke: 6, wonOpacity: 0.35 } as const;
export const LINE = { color: '#ff7aa8', width: 5 } as const;
/** Il contorno riempito e il disegno (`translate(70 40) scale(3.2)` sulla tessera 60 × 80). */
export const REVEAL = { fill: '#ffe9a8', x: 70, y: 40, scale: 3.2 } as const;

/** Il lato del pannello: `min(92vw, 360px)`, senza superare la larghezza della cornice (meno 16 per lato). */
export function dotsBoardSize(windowWidth: number): number {
  return Math.min(Math.floor(windowWidth * PANEL.share), windowWidth - 32, PANEL.maxWidth);
}

/** Il contorno per Skia, nel riquadro 320: i primi `count` punti, chiuso se `closed`. */
export function dotsPath(points: readonly DotPoint[], count: number, closed: boolean): string {
  const steps = points.slice(0, count).map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`);
  return closed ? `${steps.join(' ')} Z` : steps.join(' ');
}

/**
 * Di quanto allargare l'area toccabile di un puntino (dp): fino a metà dello spazio tra i due più vicini, così le aree non si
 * sovrappongono mai, e non oltre un bersaglio di 48 dp. `spacing` e `radius` sono nel riquadro 320.
 */
export function dotHitSlop(spacing: number, radius: number, boardSize: number): number {
  const scale = boardSize / DOTS_VIEW;
  return Math.max(0, Math.floor(Math.min(((spacing - 2 * radius - DOT.stroke) / 2) * scale, 24 - radius * scale)));
}
