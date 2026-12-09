import { CELL_PAD, CELL_RADIUS, ERASE_SIZE, MARK_WIDTH, PANEL_PAD, PANEL_RADIUS, PANEL_SHADOW, PICK_RADIUS, PICK_SHADOW, PICK_W, RING_WIDTH, SQUARE_GAP, SUDOKU_COLORS, cellRing, sudokuLayout } from './sudokuGeometry';

// Le misure e i colori del Sudoku, letti dal CSS dell'originale
const fs: { readFileSync(file: string, encoding: string): string } = jest.requireActual('fs');
const html = fs.readFileSync('reference/majoa-originale/Majoa Mahjong.html', 'utf8');
const rule = (selector: string) => new RegExp(`\\${selector}\\{[^}]*\\}`).exec(html)![0];
const number = (css: string, re: RegExp) => Number(re.exec(css)![1]);

describe('il cartone del Sudoku, come nell\'originale', () => {
  test('pannello `.sgrid`: fondo, margine, raggio e ombra', () => {
    const css = rule('.sgrid');
    expect(/background:(#[0-9a-f]{6})/.exec(css)![1]).toBe(SUDOKU_COLORS.panel);
    expect(PANEL_PAD).toBe(number(css, /padding:(\d+)px/));
    expect(PANEL_RADIUS).toBe(number(css, /border-radius:(\d+)px/));
    expect(PANEL_SHADOW).toBe(number(css, /box-shadow:0 (\d+)px 0/));
  });

  test('casella `.scell`: fondo, raggio, margine e anello; `.fixed`, `.sel` ed `.err`', () => {
    const css = rule('.scell');
    expect(/background:(#[0-9a-f]{6})/.exec(css)![1]).toBe(SUDOKU_COLORS.cell);
    expect(CELL_RADIUS).toBe(number(css, /border-radius:(\d+)px/));
    expect(CELL_PAD).toBe(number(css, /padding:(\d+)px/));
    expect(/inset 0 0 0 ([\d.]+)px (#[0-9a-f]{6})/.exec(css)!.slice(1)).toEqual([String(RING_WIDTH), SUDOKU_COLORS.ring]);
    expect(/background:(#[0-9a-f]{6})/.exec(rule('.scell.fixed'))![1]).toBe(SUDOKU_COLORS.fixed);
    expect(/inset 0 0 0 (\d+)px (#[0-9a-f]{6})/.exec(rule('.scell.sel'))!.slice(1)).toEqual([String(MARK_WIDTH), SUDOKU_COLORS.selected]);
    expect(/inset 0 0 0 (\d+)px (#[0-9a-f]{6})/.exec(rule('.scell.err'))!.slice(1)).toEqual([String(MARK_WIDTH), SUDOKU_COLORS.wrong]);
  });

  test('tasti `.spal button`: raggio, margine e ombra; `.era`: corpo e colore', () => {
    const css = rule('.spal button');
    expect(PICK_RADIUS).toBe(number(css, /border-radius:(\d+)px/));
    expect(CELL_PAD).toBe(number(css, /padding:(\d+)px/));
    expect(PICK_SHADOW).toBe(number(css, /box-shadow:0 (\d+)px 0/));
    const era = rule('.spal button.era');
    expect(ERASE_SIZE).toBe(number(era, /font-size:(\d+)px/));
    expect(/color:(#[0-9a-f]{6})/.exec(era)![1]).toBe(SUDOKU_COLORS.erase);
  });

  test('valori attesi', () => {
    expect([PANEL_PAD, PANEL_RADIUS, PANEL_SHADOW, CELL_RADIUS, CELL_PAD, PICK_RADIUS, PICK_SHADOW, RING_WIDTH, MARK_WIDTH, ERASE_SIZE]).toEqual([6, 14, 5, 8, 2, 14, 4, 1.5, 4, 26]);
  });
});

describe('sudokuLayout', () => {
  test('su uno schermo di 411 dp la casella è al massimo di 80 e il pannello la contiene tutta', () => {
    const l = sudokuLayout(411);
    expect(l.cellW).toBe(80);
    expect(l.cellH).toBe(103); // 80 × 54/42
    expect(l.gridW).toBe(4 * 80 + 3 * 6 + SQUARE_GAP);
    expect(l.gridH).toBe(4 * 103 + 3 * 6 + SQUARE_GAP);
    expect(l.panelW).toBe(l.gridW + 12);
    expect(l.panelH).toBe(l.gridH + 12);
  });

  test('su uno schermo di 360 dp la casella si stringe e il pannello sta dentro i margini di 16', () => {
    const l = sudokuLayout(360);
    expect(l.cellW).toBe(72); // ⌊(360 − 32 − 12 − 18 − 8) / 4⌋
    expect(l.panelW).toBeLessThanOrEqual(360 - 32);
    expect(l.panelW).toBe(4 * 72 + 18 + 8 + 12);
  });

  test('i tasti hanno la misura di sempre', () => {
    const l = sudokuLayout(411);
    expect([l.pickW, l.pickH]).toEqual([PICK_W, 67]); // 52 × 54/42
  });
});

describe('cellRing', () => {
  test('di solito è sottile e beige', () => {
    expect(cellRing(false, false)).toEqual({ width: 1.5, color: '#c9b98a' });
  });
  test('scelta: 4 arancione', () => {
    expect(cellRing(true, false)).toEqual({ width: 4, color: '#ff9a2e' });
  });
  test('sbagliata: 4 rosso, anche se è scelta', () => {
    expect(cellRing(false, true)).toEqual({ width: 4, color: '#ff5252' });
    expect(cellRing(true, true)).toEqual({ width: 4, color: '#ff5252' });
  });
});
