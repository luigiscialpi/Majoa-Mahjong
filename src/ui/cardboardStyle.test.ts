import { CARDBOARD, gradientPoints } from './cardboardStyle';

// I valori di `.qbig` e `.opt`, letti dall'HTML dell'originale
const fs: { readFileSync(path: string, encoding: string): string } = jest.requireActual('fs');
const html = fs.readFileSync('reference/majoa-originale/Majoa Mahjong.html', 'utf8');
const rule = (selector: string) => new RegExp(`\\${selector}\\{[^}]*\\}`).exec(html)![0];

describe('CARDBOARD', () => {
  test.each(['.qbig', '.opt'])('colori, angolo e ombra sono quelli di %s nell\'originale', (selector) => {
    const css = rule(selector);
    expect(/linear-gradient\((\d+)deg,(#[0-9a-f]{6}),(#[0-9a-f]{6})\)/.exec(css)!.slice(1)).toEqual([String(CARDBOARD.angle), CARDBOARD.from, CARDBOARD.to]);
    const shadow = /box-shadow:0 \d+px 0 rgba\(0,0,0,(\.\d+)\)/.exec(css)![1];
    expect(CARDBOARD.shadow).toBe(`rgba(0,0,0,${Number(shadow)})`);
  });
});

describe('gradientPoints', () => {
  test('180° va dall\'alto al basso e 0° dal basso all\'alto, passando dal centro', () => {
    const down = gradientPoints(100, 60, 180);
    expect([down.start.x, down.start.y, down.end.x, down.end.y].map((n) => Math.round(n * 1e6) / 1e6 + 0)).toEqual([50, 0, 50, 60]);
    const up = gradientPoints(100, 60, 0);
    expect([up.start.x, up.start.y, up.end.x, up.end.y].map((n) => Math.round(n * 1e6) / 1e6 + 0)).toEqual([50, 60, 50, 0]);
  });

  test('90° va da sinistra a destra', () => {
    const { start, end } = gradientPoints(100, 60, 90);
    expect([start.x, start.y, end.x, end.y].map((n) => Math.round(n * 1e6) / 1e6 + 0)).toEqual([0, 30, 100, 30]);
  });

  test('145° su un quadrato di 100: la linea esce dal riquadro, come in CSS', () => {
    const { start, end } = gradientPoints(100, 100, 145);
    expect(start.x).toBeCloseTo(10.06, 1);
    expect(start.y).toBeCloseTo(-7.04, 1);
    expect(end.x).toBeCloseTo(89.94, 1);
    expect(end.y).toBeCloseTo(107.04, 1);
  });

  test.each([[100, 100], [164, 164], [260, 342.67], [84, 108]])('145° su %i × %i: gli angoli opposti prendono il primo e l\'ultimo colore, il centro sta a metà', (w, h) => {
    const { start, end } = gradientPoints(w, h, 145);
    const d = { x: Math.sin((145 * Math.PI) / 180), y: -Math.cos((145 * Math.PI) / 180) };
    // l'angolo in alto a sinistra sta sulla perpendicolare per l'inizio e quello in basso a destra su quella per la fine
    expect((0 - start.x) * d.x + (0 - start.y) * d.y).toBeCloseTo(0, 6);
    expect((w - end.x) * d.x + (h - end.y) * d.y).toBeCloseTo(0, 6);
    expect((start.x + end.x) / 2).toBeCloseTo(w / 2, 6);
    expect((start.y + end.y) / 2).toBeCloseTo(h / 2, 6);
    expect(Math.hypot(end.x - start.x, end.y - start.y)).toBeCloseTo(Math.abs(w * d.x) + Math.abs(h * d.y), 6);
  });
});
