import { ARROW, GOAL_SIZE, HINT_INSET, HINT_RING_OFFSET, HINT_WIDTH, MAZE_COLORS, PANEL_PAD, PANEL_RADIUS, PANEL_SHADOW, PLAYER_SCALE, WALL, WALL_COLOR, mazeCellSize, mazePanelSize, playerSize } from './mazeGeometry';

// Misure e colori del Labirinto, letti dal CSS e dal sorgente dell'originale
const fs: { readFileSync(file: string, encoding: string): string } = jest.requireActual('fs');
const html = fs.readFileSync('reference/majoa-originale/Majoa Mahjong.html', 'utf8');
const rule = (selector: string) => new RegExp(`\\${selector}\\{[^}]*\\}`).exec(html)![0];
const num = (css: string, re: RegExp) => Number(re.exec(css)![1]);

describe('come nell\'originale', () => {
  test('pannello `.mz`: margine, raggio, ombra e fondo', () => {
    const css = rule('.mz');
    expect(PANEL_PAD).toBe(num(css, /padding:(\d+)px/));
    expect(PANEL_RADIUS).toBe(num(css, /border-radius:(\d+)px/));
    expect(PANEL_SHADOW).toBe(num(css, /box-shadow:0 (\d+)px 0/));
    expect(MAZE_COLORS.panel).toBe([...css.matchAll(/background:(#[0-9a-f]{6})/g)].pop()![1]);
  });

  test('casella `.mzc` e le sue varianti: colori, stella di 22, animale all\'84%', () => {
    const css = rule('.mzc');
    expect(MAZE_COLORS.cell).toBe(/background:(#[0-9a-f]{6})/.exec(css)![1]);
    expect(GOAL_SIZE).toBe(num(css, /font-size:(\d+)px/));
    expect(PLAYER_SCALE).toBe(num(rule('.mzc svg'), /width:(\d+)%/) / 100);
    expect(MAZE_COLORS.goal).toBe(/background:(#[0-9a-f]{6})/.exec(rule('.mzc.goal'))![1]);
    expect(MAZE_COLORS.here).toBe(/background:(#[0-9a-f]{6})/.exec(rule('.mzc.here'))![1]);
  });

  test('i muri: 3 di bordo, di colore `#6b4a2a`', () => {
    expect(html).toContain(`${WALL}px solid ${WALL_COLOR}`);
  });

  test('anello dell\'aiuto `.hintA`: 4 di spessore e `#ffe27a`, spostato di 2 verso dentro', () => {
    const css = rule('.hintA');
    expect(/outline:(\d+)px solid (#[0-9a-f]{6})/.exec(css)!.slice(1)).toEqual([String(HINT_WIDTH), MAZE_COLORS.hint]);
    expect(HINT_INSET).toBe(-num(css, /outline-offset:(-\d+)px/));
    expect(HINT_RING_OFFSET).toBe(HINT_INSET - WALL);
  });

  test('frecce `.dpad`: colonne di 60, intervallo 8, altezza 50, raggio 12 e simbolo di 24', () => {
    const pad = rule('.dpad');
    expect(ARROW.width).toBe(num(pad, /repeat\(4,(\d+)px\)/));
    expect(ARROW.gap).toBe(num(pad, /gap:(\d+)px/));
    const button = rule('.dpad button');
    expect(ARROW.height).toBe(num(button, /min-height:(\d+)px/));
    expect(ARROW.radius).toBe(num(button, /border-radius:(\d+)px/));
    expect(ARROW.size).toBe(num(button, /font-size:(\d+)px/));
    // l'ombra piena viene dalla regola `button` di base, di cui le frecce non cambiano il `box-shadow`
    expect(button).not.toContain('box-shadow');
    expect(ARROW.shadow).toBe(num(/^button\{[^}]*\}/m.exec(html)![0], /box-shadow:0 (\d+)px 0/));
  });
});

describe('mazeCellSize come `sizeFor` e `buildMaze` dell\'originale', () => {
  // Le cifre del calcolo (margine 28, tetto 380, minimo 34, altezza tolta 330, tetto 340 / n) lette dal sorgente
  const sizeFor = html.slice(html.indexOf('function sizeFor'), html.indexOf('function sizeFor') + 400);
  const build = html.slice(html.indexOf('function buildMaze'), html.indexOf('function buildMaze') + 5000);
  const [margin, cap] = /Math\.min\(window\.innerWidth-(\d+),(\d+)\)/.exec(sizeFor)!.slice(1).map(Number);
  const floor = num(sizeFor, /Math\.max\((\d+),Math\.floor/);
  const [pad, tray] = /Math\.min\(sizeFor\(n,n,(\d+)\),Math\.floor\((\d+)\/n\)\)/.exec(build)!.slice(1).map(Number);

  /** La stessa formula dell'originale, scritta con le cifre lette sopra. */
  const original = (n: number, w: number, h: number) => Math.min(Math.max(floor, Math.floor(Math.min(Math.min(w - margin, cap) / n, (h - pad) / n))), Math.floor(tray / n));

  test('le cifre lette sono quelle attese', () => {
    expect([margin, cap, floor, pad, tray]).toEqual([28, 380, 34, 330, 340]);
  });

  test.each([[5], [7], [9]])('lato %i: stessa casella dell\'originale su ogni larghezza e altezza', (n) => {
    const different: string[] = [];
    for (let w = 300; w <= 460; w++) {
      for (let h = 380; h <= 1400; h += 3) {
        if (mazeCellSize(n, w, h) !== original(n, w, h)) different.push(`${w}x${h}`);
      }
    }
    expect(different).toEqual([]);
  });
});

describe('mazeCellSize', () => {
  test('su uno schermo ampio la casella non supera 340 / n', () => {
    expect([5, 7, 9].map((n) => mazeCellSize(n, 750, 1334))).toEqual([68, 48, 37]);
  });

  test('su un telefono di 411 × 891 dp', () => {
    expect([5, 7, 9].map((n) => mazeCellSize(n, 411, 891))).toEqual([68, 48, 37]);
  });

  test('su uno schermo stretto (360 dp) la casella si stringe: 332 / 9 = 36', () => {
    expect(mazeCellSize(9, 360, 800)).toBe(36);
  });

  test('su uno schermo corto la casella non scende sotto 34', () => {
    expect(mazeCellSize(9, 411, 500)).toBe(34);
    expect(mazeCellSize(5, 411, 300)).toBe(34);
  });

  test('l\'altezza libera (schermo meno 330) limita la casella', () => {
    expect(mazeCellSize(9, 411, 650)).toBe(35); // (650 − 330) / 9 = 35,5
  });
});

describe('mazePanelSize e playerSize', () => {
  test('il pannello è le caselle più 6 per lato', () => {
    expect(mazePanelSize(5, 68)).toBe(352);
    expect(mazePanelSize(9, 37)).toBe(345);
  });

  test('l\'animale è l\'84% della casella tolti i muri', () => {
    expect(playerSize(68)).toBe(Math.round(62 * 0.84));
    expect(playerSize(37)).toBe(Math.round(31 * 0.84));
    expect(playerSize(34)).toBe(Math.round(28 * 0.84));
  });
});
