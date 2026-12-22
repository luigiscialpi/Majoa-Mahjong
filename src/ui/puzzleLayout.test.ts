import { BODY_GAP, HINT_RING, sizeFor } from './puzzleLayout';

// `sizeFor` e `.hintA` letti dal sorgente dell'originale
const fs: { readFileSync(file: string, encoding: string): string } = jest.requireActual('fs');
const html = fs.readFileSync('reference/majoa-originale/Majoa Mahjong.html', 'utf8');
const source = html.slice(html.indexOf('function sizeFor'), html.indexOf('function sizeFor') + 400);
const [margin, cap] = /Math\.min\(window\.innerWidth-(\d+),(\d+)\)/.exec(source)!.slice(1).map(Number);
const floor = Number(/Math\.max\((\d+),Math\.floor/.exec(source)![1]);

/** La stessa formula dell'originale, scritta con le cifre lette sopra. */
const original = (columns: number, rows: number, pad: number, w: number, h: number) =>
  Math.max(floor, Math.floor(Math.min(Math.min(w - margin, cap) / columns, (h - pad) / rows)));

describe('sizeFor', () => {
  test('le cifre sono quelle dell\'originale: margine 28, tetto 380, minimo 34', () => {
    expect([margin, cap, floor]).toEqual([28, 380, 34]);
  });

  test.each([
    [3, 2.9, 260],
    [3, 6.9, 260],
    [4, 6.9, 260],
    [5, 5, 330],
    [9, 9, 330],
  ])('%i colonne, %f righe, %i tolti: stessa casella dell\'originale su ogni larghezza e altezza', (columns, rows, pad) => {
    const different: string[] = [];
    for (let w = 280; w <= 460; w++) {
      for (let h = 300; h <= 1400; h += 3) {
        if (sizeFor(columns, rows, pad, w, h) !== original(columns, rows, pad, w, h)) different.push(`${w}x${h}`);
      }
    }
    expect(different).toEqual([]);
  });
});

describe('BODY_GAP', () => {
  test('`#puzBody`: le parti stanno a 12 una dall\'altra', () => {
    expect(BODY_GAP).toBe(Number(/#puzBody\{[^}]*gap:(\d+)px/.exec(html)![1]));
  });
});

describe('HINT_RING', () => {
  test('`.hintA`: 4 dp gialli `#ffe27a` a 2 dp dal bordo esterno', () => {
    const css = /\.hintA\{([^}]*)\}/.exec(html)![1];
    expect(/outline:(\d+)px solid (#[0-9a-f]{6})/.exec(css)!.slice(1)).toEqual([String(HINT_RING.width), HINT_RING.color]);
    expect(HINT_RING.inset).toBe(-Number(/outline-offset:(-\d+)px/.exec(css)![1]));
  });
});
