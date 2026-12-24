import { HUE_ROTATE_DEGREES, HUE_SATURATE } from '../domain/differencesPuzzle';
import { CARDBOARD } from './cardboardStyle';
import { BODY_GAP } from './puzzleLayout';
import { BADGE, CELL, GRID_GAP, HUE_MATRIX, NOTE, RING, differencesCellHeight, differencesCellWidth, differencesInner, hueSaturateMatrix } from './differencesGeometry';

// Misure e colori letti dal sorgente dell'originale: il CSS e le righe di `buildDiff`
const fs: { readFileSync(file: string, encoding: string): string } = jest.requireActual('fs');
const html = fs.readFileSync('reference/majoa-originale/Majoa Mahjong.html', 'utf8');
const rule = (selector: string) => new RegExp(`${selector.replace(/[.#]/g, '\\$&')}\\{([^}]*)\\}`).exec(html)![1];
const num = (text: string, pattern: RegExp) => Number(pattern.exec(text)![1]);
const buildDiff = html.slice(html.indexOf('function buildDiff'), html.indexOf('// ---- Smista i barattoli ----'));
const sizeSource = html.slice(html.indexOf('function sizeFor'), html.indexOf('function sizeFor') + 400);

describe('le misure, come nell\'originale', () => {
  test('`#puzBody` e `.dgrid`: intervallo di 12 tra le parti e di 6 tra le caselle', () => {
    expect(BODY_GAP).toBe(num(rule('#puzBody'), /gap:(\d+)px/));
    expect(GRID_GAP).toBe(num(rule('.dgrid'), /gap:(\d+)px/));
  });

  test('`.dcell`: margine 3, raggio 10 e ombra piena di 3 con il nero al 35% del cartone', () => {
    const css = rule('.dcell');
    expect(CELL.pad).toBe(num(css, /padding:(\d+)px/));
    expect(CELL.radius).toBe(num(css, /border-radius:(\d+)px/));
    expect(CELL.shadow).toBe(num(css, /box-shadow:0 (\d+)px 0 rgba/));
    expect(/rgba\(0,0,0,(\.\d+)\)/.exec(css)![1]).toBe(CARDBOARD.shadow.replace(/^rgba\(0,0,0,0/, '').replace(')', ''));
  });

  test('`.dcell.ok` e `.dcell.bad`: anello interno di 4 dp, verde e rosso', () => {
    const ok = /inset 0 0 0 (\d+)px (#[0-9a-f]{6})/.exec(rule('.dcell.ok'))!;
    const bad = /inset 0 0 0 (\d+)px (#[0-9a-f]{6})/.exec(rule('.dcell.bad'))!;
    expect([RING.width, RING.ok, RING.bad]).toEqual([Number(ok[1]), ok[2], bad[2]]);
    expect(Number(bad[1])).toBe(RING.width);
  });

  test('`.bdg`: a 2 dal bordo destro, a 0 da quello alto, di 22', () => {
    const css = rule('.dcell .bdg');
    expect([BADGE.right, BADGE.top, BADGE.size]).toEqual([num(css, /right:(\d+)px/), num(css, /top:(\d+)/), num(css, /font-size:(\d+)px/)]);
  });

  test('`.difnote` e i colori della frase e della freccia ▼', () => {
    const css = rule('.difnote');
    expect([NOTE.size, NOTE.lineHeight]).toEqual([num(css, /font-size:([\d.]+)px/), num(css, /line-height:([\d.]+)/)]);
    expect(/cap\.style\.color='(#[0-9a-f]{6})'/.exec(buildDiff)![1]).toBe(NOTE.caption);
    expect(/sep\.style\.color='(#[0-9a-f]{6})'/.exec(buildDiff)![1]).toBe(NOTE.separator);
    expect(buildDiff).toContain(`sep.textContent='${NOTE.separatorGlyph}'`);
  });

  test('l\'altezza della casella è 1,18 volte la larghezza, arrotondata, e la larghezza non supera 96', () => {
    expect(CELL.ratio).toBe(num(buildDiff, /Math\.round\(cw\*([\d.]+)\)/));
    expect(CELL.maxWidth).toBe(num(buildDiff, /sizeFor\(cfgD\.c,cfgD\.r\*2\+\.9,260\),(\d+)\)/));
    expect([60, 77, 96].map(differencesCellHeight)).toEqual([71, 91, 113]);
    expect(differencesInner(96)).toEqual({ width: 90, height: 107 });
  });
});

describe('differencesCellWidth', () => {
  // La stessa formula dell'originale: `Math.min(sizeFor(c, r * 2 + .9, 260), 96)` con le cifre lette dal sorgente
  const [margin, cap] = /Math\.min\(window\.innerWidth-(\d+),(\d+)\)/.exec(sizeSource)!.slice(1).map(Number);
  const floor = num(sizeSource, /Math\.max\((\d+),Math\.floor/);
  const [pad, max] = /sizeFor\(cfgD\.c,cfgD\.r\*2\+\.9,(\d+)\),(\d+)\)/.exec(buildDiff)!.slice(1).map(Number);
  const original = (c: number, r: number, w: number, h: number) =>
    Math.min(Math.max(floor, Math.floor(Math.min(Math.min(w - margin, cap) / c, (h - pad) / (r * 2 + 0.9)))), max);

  test.each([[3, 2], [3, 3], [4, 3]])('%i colonne e %i righe: non supera mai l\'originale e fa stare le due griglie nello schermo', (columns, rows) => {
    const tooBig: string[] = [];
    const overflow: string[] = [];
    for (let w = 280; w <= 460; w++) {
      for (let h = 640; h <= 1400; h += 10) {
        const cw = differencesCellWidth(columns, rows, w, h);
        if (cw > original(columns, rows, w, h)) tooBig.push(`${w}x${h}`);
        const totalGridsH = 2 * (rows * differencesCellHeight(cw) + (rows - 1) * GRID_GAP);
        if (cw > 34 && totalGridsH + 320 > h + 2) overflow.push(`${w}x${h}:${totalGridsH}`);
      }
    }
    expect(tooBig).toEqual([]);
    expect(overflow).toEqual([]);
  });

  test('su un telefono di 411 × 891 le tre griglie hanno le caselle di 96, 77 e 77 (due griglie 4×3 intere senza scorrere)', () => {
    expect([differencesCellWidth(3, 2, 411, 891), differencesCellWidth(3, 3, 411, 891), differencesCellWidth(4, 3, 411, 891)]).toEqual([96, 77, 77]);
  });
});

describe('hueSaturateMatrix', () => {
  const luminance = [0.213, 0.715, 0.072];
  const row = (m: readonly number[], i: number) => m.slice(i * 5, i * 5 + 3);

  test('lo schema è 4 × 5: l\'ultima colonna è zero e l\'alfa resta com\'è', () => {
    expect(HUE_MATRIX).toHaveLength(20);
    expect([3, 4, 8, 9, 13, 14].map((i) => HUE_MATRIX[i])).toEqual([0, 0, 0, 0, 0, 0]);
    expect(HUE_MATRIX.slice(15)).toEqual([0, 0, 0, 1, 0]);
  });

  test('senza rotazione e con saturazione 1 non cambia nulla', () => {
    const identity = hueSaturateMatrix(0, 1);
    [[1, 0, 0], [0, 1, 0], [0, 0, 1]].forEach((expected, i) => row(identity, i).forEach((v, j) => expect(v).toBeCloseTo(expected[j], 10)));
    row(hueSaturateMatrix(360, 1), 0).forEach((v, j) => expect(v).toBeCloseTo([1, 0, 0][j], 10));
  });

  test('il grigio resta grigio: ogni riga somma a 1, anche con la saturazione', () => {
    for (let i = 0; i < 3; i++) expect(row(HUE_MATRIX, i).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 3);
  });

  test('la luminosità si conserva: i pesi `0,213 0,715 0,072` per le colonne danno gli stessi pesi', () => {
    for (let j = 0; j < 3; j++) expect([0, 1, 2].reduce((sum, i) => sum + luminance[i] * HUE_MATRIX[i * 5 + j], 0)).toBeCloseTo(luminance[j], 3);
  });

  test('saturazione 0: tutte le righe sono i pesi della luminosità (grigio)', () => {
    const gray = hueSaturateMatrix(150, 0);
    for (let i = 0; i < 3; i++) row(gray, i).forEach((v, j) => expect(v).toBeCloseTo(luminance[j], 3)); // i coefficienti della specifica sono arrotondati a tre cifre
  });

  test('gli angoli e la saturazione sono quelli dell\'originale: 150° e 1,5', () => {
    expect(HUE_MATRIX).toEqual(hueSaturateMatrix(HUE_ROTATE_DEGREES, HUE_SATURATE));
    expect([HUE_ROTATE_DEGREES, HUE_SATURATE]).toEqual([150, 1.5]);
  });

  test('i valori di `hue-rotate(150deg) saturate(1.5)` dalle formule della specifica', () => {
    const expected = [
      [-0.9691, 1.1077, 0.8614],
      [0.5969, 0.45, -0.0468],
      [-0.1006, 2.1802, -1.0796],
    ];
    expected.forEach((r, i) => row(HUE_MATRIX, i).forEach((v, j) => expect(v).toBeCloseTo(r[j], 3)));
  });
});
