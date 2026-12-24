/** Il cartone dell'originale: `linear-gradient(145deg,#fffdf3,#eadcb4)` con ombra piena `rgba(0,0,0,.35)`, senza sfocatura. */
export const CARDBOARD = { from: '#fffdf3', to: '#eadcb4', angle: 145, shadow: 'rgba(0,0,0,0.35)' } as const;

export type Point = { readonly x: number; readonly y: number };

/**
 * I punti di partenza e di arrivo di un `linear-gradient(<angolo>deg, …)` di CSS in un riquadro `width × height`: l'angolo
 * è in senso orario da «verso l'alto», la linea passa dal centro e ha lunghezza `|w·sen| + |h·cos|`, così gli angoli
 * opposti prendono esattamente il primo e l'ultimo colore.
 */
export function gradientPoints(width: number, height: number, angleDeg: number): { start: Point; end: Point } {
  const radians = (angleDeg * Math.PI) / 180;
  const dx = Math.sin(radians);
  const dy = -Math.cos(radians);
  const half = (Math.abs(width * dx) + Math.abs(height * dy)) / 2;
  const cx = width / 2;
  const cy = height / 2;
  return { start: { x: cx - dx * half, y: cy - dy * half }, end: { x: cx + dx * half, y: cy + dy * half } };
}
