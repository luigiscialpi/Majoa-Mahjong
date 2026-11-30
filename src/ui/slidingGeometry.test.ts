/** @jest-environment node */
import { ART_SIZE, ART_X, ART_Y, SVG_HEIGHT, SVG_WIDTH, pieceLayout } from './slidingGeometry';

// Modulo di Node senza tipi nel progetto (`tsconfig.json` ha solo `jest`): `requireActual` lo restituisce come `any`.
const { readFileSync } = jest.requireActual('node:fs') as { readFileSync(path: string, encoding: 'utf8'): string };
const html = readFileSync('reference/majoa-originale/Majoa Mahjong.html', 'utf8'); // percorso dalla radice del progetto

/** Dove cade sullo schermo il punto (u, v) delle unità dell'SVG, per un pezzo messo in una casella. */
const onScreen = (layout: ReturnType<typeof pieceLayout>, size: number, u: number, v: number) => {
  const k = size / ART_SIZE;
  return { x: layout.origin.x + u * k, y: layout.origin.y + v * k };
};

describe('pieceLayout', () => {
  test.each([[3, 3, 300], [4, 4, 360], [5, 5, 355]])('%i×%i: la porzione di ogni pezzo cade esattamente sulla casella dove lo si mette', (columns, rows, size) => {
    const cellW = size / columns;
    const cellH = size / rows;
    for (let piece = 0; piece < columns * rows; piece++) {
      for (const cell of [0, columns * rows - 1, Math.floor((columns * rows) / 2)]) {
        const layout = pieceLayout(piece, cell, columns, rows, size, 0);
        const col = piece % columns;
        const row = Math.floor(piece / columns);
        // angoli della porzione del pezzo nelle unità dell'SVG
        const topLeft = onScreen(layout, size, ART_X + (col * ART_SIZE) / columns, ART_Y + (row * ART_SIZE) / rows);
        const bottomRight = onScreen(layout, size, ART_X + ((col + 1) * ART_SIZE) / columns, ART_Y + ((row + 1) * ART_SIZE) / rows);
        const x = (cell % columns) * cellW;
        const y = Math.floor(cell / columns) * cellH;
        expect(topLeft.x).toBeCloseTo(x, 6);
        expect(topLeft.y).toBeCloseTo(y, 6);
        expect(bottomRight.x).toBeCloseTo(x + cellW, 6);
        expect(bottomRight.y).toBeCloseTo(y + cellH, 6);
      }
    }
  });

  test('a tavola finita i pezzi ricompongono il quadrato di 58 unità senza buchi né sovrapposizioni', () => {
    const size = 300;
    const layouts = Array.from({ length: 9 }, (_, i) => pieceLayout(i, i, 3, 3, size, 0));
    // il pezzo i, nella casella i, ha l'SVG sempre nello stesso posto: la stessa origine per tutti
    for (const layout of layouts) {
      expect(layout.origin.x).toBeCloseTo(layouts[0].origin.x, 9);
      expect(layout.origin.y).toBeCloseTo(layouts[0].origin.y, 9);
    }
    // e l'origine è quella che porta il punto (1, 11) in (0, 0)
    expect(layouts[0].origin.x).toBeCloseTo(-ART_X * (size / ART_SIZE), 6);
    expect(layouts[0].origin.y).toBeCloseTo(-ART_Y * (size / ART_SIZE), 6);
    const clips = layouts.map((layout) => layout.clip);
    expect(clips[0]).toEqual({ x: 0, y: 0, width: 100, height: 100 });
    expect(clips[8]).toEqual({ x: 200, y: 200, width: 100, height: 100 });
  });

  test('lo spazio tra i pezzi stringe il ritaglio di mezzo gap per lato', () => {
    expect(pieceLayout(0, 4, 3, 3, 300, 4).clip).toEqual({ x: 102, y: 102, width: 96, height: 96 });
  });

  test('l\'SVG intero si disegna ingrandito perché le 58 unità riempiano la tavola', () => {
    const { svg } = pieceLayout(0, 0, 4, 4, 290, 0);
    expect(svg).toEqual({ width: 300, height: 400 });
  });
});

describe('costanti del ritaglio', () => {
  test('sono quelle di buildSlide nell\'originale: quadrato di 58 unità che parte da (1, 11)', () => {
    expect(html).toContain('viewBox="1 11 58 58"'); // il modello
    expect(html).toContain('pw=58/cols, ph=58/rows');
    expect(html).toContain('(1+(v%cols)*pw)'); // x del pezzo v
    expect(html).toContain('(11+Math.floor(v/cols)*ph)'); // y del pezzo v
    expect([ART_X, ART_Y, ART_SIZE]).toEqual([1, 11, 58]);
    expect([SVG_WIDTH, SVG_HEIGHT]).toEqual([60, 80]);
  });
});
