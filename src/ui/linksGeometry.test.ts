import { CELL, GRID, linksBoardSize, linksCellAt, linksCellOrigin, linksCellSize } from './linksGeometry';

// Misure e colori letti dal sorgente dell'originale: il CSS e le righe di `buildPairs`
const fs: { readFileSync(file: string, encoding: string): string } = jest.requireActual('fs');
const html = fs.readFileSync('reference/majoa-originale/Majoa Mahjong.html', 'utf8');
const rule = (selector: string) => new RegExp(`\\n${selector.replace(/\./g, '\\.')}\\{([^}]*)\\}`).exec(html)![1];
const num = (text: string, pattern: RegExp) => Number(pattern.exec(text)![1]);
const source = html.slice(html.indexOf('function buildPairs'), html.indexOf('// ---- Cerca parole ----'));
const sizeSource = html.slice(html.indexOf('function sizeFor'), html.indexOf('function sizeFor') + 400);

test('`.pgrid`: intervallo 3, margine 6, raggio 12, fondo crema e ombra piena di 5', () => {
  const css = rule('.pgrid');
  expect([GRID.gap, GRID.pad, GRID.radius, GRID.shadow]).toEqual([num(css, /gap:(\d+)px/), num(css, /padding:(\d+)px/), num(css, /border-radius:(\d+)px/), num(css, /box-shadow:0 (\d+)px 0/)]);
  expect(GRID.color).toBe(/background:(#[0-9a-f]{6})/.exec(css)![1]);
});

test('`.pcell`: raggio 6, fondo crema chiaro e testo di 18; l\'animale al 92%', () => {
  const css = rule('.pcell');
  expect([CELL.radius, CELL.dot]).toEqual([num(css, /border-radius:(\d+)px/), num(css, /font-size:(\d+)px/)]);
  expect(CELL.color).toBe(/background:(#[0-9a-f]{6})/.exec(css)![1]);
  expect(CELL.art).toBe(num(rule('.pcell svg'), /width:(\d+)%/) / 100);
});

test('anello di 3 sugli animali e colore del tracciato con `66`', () => {
  expect(CELL.ring).toBe(num(source, /inset 0 0 0 (\d+)px '\+colors/));
  expect(source).toContain(`colors[own%colors.length]+'${CELL.tint}':'${CELL.color}'`);
});

test('il lato della casella è quello dell\'originale su ogni larghezza e altezza', () => {
  const [margin, cap] = /Math\.min\(window\.innerWidth-(\d+),(\d+)\)/.exec(sizeSource)!.slice(1).map(Number);
  const floor = num(sizeSource, /Math\.max\((\d+),Math\.floor/);
  const [pad, tray] = /Math\.min\(sizeFor\(n,n,(\d+)\),Math\.floor\((\d+)\/n\)\)/.exec(source)!.slice(1).map(Number);
  const original = (n: number, w: number, h: number) => Math.min(Math.max(floor, Math.floor(Math.min(Math.min(w - margin, cap) / n, (h - pad) / n))), Math.floor(tray / n));
  const different: string[] = [];
  for (const n of [4, 5, 6]) {
    for (let w = 280; w <= 460; w++) {
      for (let h = 300; h <= 1400; h += 3) if (linksCellSize(n, w, h) !== original(n, w, h)) different.push(`${n}: ${w}x${h}`);
    }
  }
  expect(different).toEqual([]);
});

test('il pannello è le caselle più gli intervalli e il margine', () => {
  expect([linksBoardSize(4, 85), linksBoardSize(6, 56)]).toEqual([361, 363]);
});

describe('linksCellAt', () => {
  test.each([4, 5, 6])('griglia %i: ogni punto dentro una casella dà quella casella', (n) => {
    const cell = 56;
    for (let i = 0; i < n * n; i++) {
      const { left, top } = linksCellOrigin(i, n, cell);
      for (const [dx, dy] of [[0, 0], [cell / 2, cell / 2], [cell - 0.5, cell - 0.5]]) expect(linksCellAt(left + dx, top + dy, n, cell)).toBe(i);
    }
  });

  test('margine, intervalli e fuori dal pannello non sono caselle', () => {
    const size = linksBoardSize(4, 56);
    for (const [x, y] of [[0, 30], [30, 5], [6 + 56, 30], [30, 6 + 56 + 2], [size - 1, 30], [30, size + 10], [-4, 30]]) expect(linksCellAt(x, y, 4, 56)).toBe(-1);
  });
});
