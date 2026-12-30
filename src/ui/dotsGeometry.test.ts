import { DOTS_CONFIG, createDots, minSpacing } from '../domain/dotsPuzzle';
import { DOT, LINE, PANEL, REVEAL, dotHitSlop, dotsBoardSize, dotsPath } from './dotsGeometry';

// Misure e colori letti dal sorgente dell'originale: il CSS di `.dotsvg` e le righe di `buildDots`
const fs: { readFileSync(file: string, encoding: string): string } = jest.requireActual('fs');
const html = fs.readFileSync('reference/majoa-originale/Majoa Mahjong.html', 'utf8');
const css = /\n\.dotsvg\{([^}]*)\}/.exec(html)![1];
const source = html.slice(html.indexOf('function buildDots'), html.indexOf('// ================= ALBUM DA COLLEZIONARE'));
const aid = html.slice(html.indexOf("if(k==='dots')puz.aidFn"), html.indexOf("if(k==='dots')puz.aidFn") + 600);
const num = (text: string, pattern: RegExp) => Number(pattern.exec(text)![1]);

test('`.dotsvg`: fondo crema, raggio 16, ombra piena di 5, `min(92vw,360px)`', () => {
  expect(PANEL.color).toBe(/background:(#[0-9a-f]{6})/.exec(css)![1]);
  expect([PANEL.radius, PANEL.shadow]).toEqual([num(css, /border-radius:(\d+)px/), num(css, /box-shadow:0 (\d+)px 0/)]);
  expect(css).toContain(`width:min(${PANEL.share * 100}vw,${PANEL.maxWidth}px)`);
});

test('i puntini: bianco, arancio il prossimo, verde l\'unito, contorno scuro di 2,4, numero grande 1,05 raggi', () => {
  expect(source).toContain(`fill="'+(i===0?'${DOT.next}':'${DOT.fill}')+'" stroke="${DOT.ink}" stroke-width="${DOT.stroke}"`);
  expect(source).toContain(`g.firstChild.setAttribute('fill','${DOT.done}')`);
  expect(DOT.textScale).toBe(num(source, /font-size="'\+\(rad\*([\d.]+)\)/));
  expect(DOT.wonOpacity).toBe(num(source, /d\.setAttribute\('opacity','([\d.]+)'\)/));
});

test('l\'aiuto cerchia di rosso, spessore 6', () => {
  expect(aid).toContain(`c.setAttribute('stroke','${DOT.hint}'); c.setAttribute('stroke-width','${DOT.hintStroke}')`);
});

test('linee di 5 rosa, contorno riempito e disegno spostato di 70, 40 e ingrandito 3,2 volte', () => {
  expect(source).toContain(`l.setAttribute('stroke','${LINE.color}');l.setAttribute('stroke-width','${LINE.width}')`);
  expect(source).toContain(`fill="${REVEAL.fill}" stroke="${LINE.color}"`);
  expect(source).toContain(`translate(${REVEAL.x} ${REVEAL.y}) scale(${REVEAL.scale})`);
});

test('il pannello non esce dalla cornice e non supera 360', () => {
  expect([320, 360, 411, 750].map(dotsBoardSize)).toEqual([288, 328, 360, 360]);
});

test('il contorno: i primi punti, chiuso solo alla fine', () => {
  const points = [[1, 2], [3.25, 4], [5, 6]] as const;
  expect(dotsPath(points, 2, false)).toBe('M1.0 2.0 L3.3 4.0');
  expect(dotsPath(points, 3, true)).toBe('M1.0 2.0 L3.3 4.0 L5.0 6.0 Z');
});

test.each(['easy', 'medium', 'hard'] as const)('%s: l\'area toccabile allargata non si sovrappone a quella del puntino vicino e non supera 48 dp', (difficulty) => {
  const game = createDots(difficulty, [0, 1, 2], 1);
  expect(game.points).toHaveLength(DOTS_CONFIG[difficulty].dots);
  for (const board of [288, 328, 360]) {
    const scale = board / 320;
    const slop = dotHitSlop(minSpacing(game.points), game.radius, board);
    const target = (2 * game.radius + DOT.stroke) * scale + 2 * slop;
    expect(slop).toBeGreaterThanOrEqual(0);
    expect(target).toBeLessThanOrEqual(minSpacing(game.points) * scale + 1e-9);
    expect(target).toBeLessThanOrEqual(48 + DOT.stroke * scale);
  }
});
