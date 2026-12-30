import { STAR_DESIGN, DESIGN_COUNT } from '../infrastructure/content/legacyThemes';
import {
  DOTS_CONFIG,
  DOTS_HINT_MS,
  DOTS_MARGIN,
  DOTS_MESSAGE_MS,
  DOTS_VIEW,
  DOTS_WIN_DELAY_MS,
  FLOWER_REVEAL_DESIGN,
  STAR_REVEAL_DESIGN,
  canRefundDots,
  createDots,
  dotShape,
  dotsStars,
  hintDot,
  isDotsWon,
  minSpacing,
  tapDot,
  type DotShape,
} from './dotsPuzzle';
import { PUZZLE_HINTS, type PuzzleDifficulty } from './puzzles';

// `dotShape` e `buildDots` dell'originale eseguiti (il secondo su un DOM finto) come oracolo
const fs: { readFileSync(file: string, encoding: string): string } = jest.requireActual('fs');
const html = fs.readFileSync('reference/majoa-originale/Majoa Mahjong.html', 'utf8');
const shapeSource = html.slice(html.indexOf('function dotShape'), html.indexOf('function buildDots'));
const buildSource = html.slice(html.indexOf('function buildDots'), html.indexOf('// ================= ALBUM DA COLLEZIONARE'));
const originalShape = new Function(`${shapeSource}; return dotShape;`)() as (kind: DotShape, n: number) => [number, number][];

const POOL = Array.from({ length: 28 }, (_, i) => i);
const LEVELS: readonly (readonly [PuzzleDifficulty, 1 | 2 | 3])[] = [['easy', 1], ['medium', 2], ['hard', 3]];
const newGame = (difficulty: PuzzleDifficulty = 'easy', seed = 1) => createDots(difficulty, POOL, seed);

type El = { children: El[]; attrs: Record<string, string>; style: Record<string, string>; firstChild: El; onclick: () => void; innerHTML: string };
const element = (): El => {
  const attrs: Record<string, string> = {};
  const children: El[] = [];
  let first: El | null = null;
  return {
    children,
    attrs,
    style: {},
    innerHTML: '',
    onclick: () => {},
    get firstChild() {
      return (first ??= element());
    },
    appendChild: (child: El) => children.push(child),
    setAttribute: (name: string, value: unknown) => (attrs[name] = String(value)),
  } as unknown as El;
};

function original(level: 1 | 2 | 3) {
  const puz = { errors: 0, moves: 0 } as { errors: number; moves: number; next: number; N: number; rad: number };
  const won: number[] = [];
  const body = element();
  const env = {
    puz,
    dotShape: originalShape,
    STAR_IDX: STAR_DESIGN,
    animalPick: () => [0],
    TYPES: {},
    document: { createElementNS: () => element() },
    puzInfo: () => {},
    tx: () => '',
    SND: { select: () => {}, blocked: () => {} },
    starsBy: (e: number, a: number, b: number) => (e <= a ? 3 : e <= b ? 2 : 1),
    puzWin: (stars: number) => won.push(stars),
  };
  new Function('env', `with (env) { ${buildSource}; return buildDots; }`)(env)(body, level);
  const dots = body.children[0].children.slice(2); // prima ci sono le linee e il disegno
  return { puz, won, dots };
}

describe('le costanti, come nell\'originale', () => {
  test('forme, punti, riquadro, margine e disegni', () => {
    expect(buildSource).toContain("kind=['star','heart','flower'][r-1], pts=dotShape(kind,[14,20,22][r-1])");
    expect(LEVELS.map(([d]) => [DOTS_CONFIG[d].shape, DOTS_CONFIG[d].dots])).toEqual([['star', 14], ['heart', 20], ['flower', 22]]);
    expect(buildSource).toContain(`S=${DOTS_VIEW}`);
    expect(buildSource).toContain(`return [${DOTS_MARGIN}+p[0]*(S-${2 * DOTS_MARGIN}),${DOTS_MARGIN}+p[1]*(S-${2 * DOTS_MARGIN})];`);
    expect(buildSource).toContain(`ty=(kind==='star')?STAR_IDX:(kind==='flower'?${FLOWER_REVEAL_DESIGN}:animalPick(1)[0])`);
    expect(STAR_REVEAL_DESIGN).toBe(STAR_DESIGN);
    expect(FLOWER_REVEAL_DESIGN).toBeLessThan(DESIGN_COUNT);
  });

  test('stelle con 0 e 3 errori, esito dopo 1,4 s, punto cerchiato per 2,6 s, messaggio di 3,2 s', () => {
    expect(buildSource).toContain('var st=starsBy(puz.errors,0,3)');
    expect(DOTS_WIN_DELAY_MS).toBe(Number(/puzWin\(st,(\d+)\)/.exec(buildSource)![1]));
    expect(DOTS_HINT_MS).toBe(Number(/c\.setAttribute\('stroke-width','2\.4'\);\},(\d+)\)/.exec(html)![1]));
    expect(DOTS_MESSAGE_MS).toBe(Number(/function puzAid[\s\S]{0,900}?puzMsg\(r,(\d+)\)/.exec(html)![1]));
  });
});

describe('le forme', () => {
  test.each([['star', 14], ['heart', 20], ['flower', 22]] as const)('%s: gli stessi punti di `dotShape`', (shape, n) => {
    const ours = dotShape(shape, n);
    const theirs = originalShape(shape, n);
    expect(ours).toHaveLength(theirs.length);
    ours.forEach((p, i) => {
      expect(p[0]).toBeCloseTo(theirs[i][0], 10);
      expect(p[1]).toBeCloseTo(theirs[i][1], 10);
    });
  });

  test.each(LEVELS)('%s: punti dentro il riquadro, mai sovrapposti, e il raggio dell\'originale', (difficulty, level) => {
    const s = newGame(difficulty);
    for (const [x, y] of s.points) {
      expect(x).toBeGreaterThanOrEqual(DOTS_MARGIN - 1e-9);
      expect(y).toBeLessThanOrEqual(DOTS_VIEW - DOTS_MARGIN + 1e-9);
    }
    expect(minSpacing(s.points)).toBeGreaterThan(2 * s.radius);
    expect(s.radius).toBeCloseTo(original(level).puz.rad, 10);
  });

  test('il disegno: stella e fiore fissi, il cuore un animale del pool scelto dal seme', () => {
    expect([newGame('easy').design, newGame('hard').design]).toEqual([STAR_REVEAL_DESIGN, FLOWER_REVEAL_DESIGN]);
    const hearts = new Set(Array.from({ length: 100 }, (_, i) => newGame('medium', i + 1).design));
    expect([...hearts].every((d) => POOL.includes(d))).toBe(true);
    expect(hearts.size).toBeGreaterThan(10);
    expect(newGame('medium', 7)).toEqual(newGame('medium', 7));
  });
});

describe('toccare i punti, come nell\'originale', () => {
  test.each(LEVELS)('%s: 100 partite di tocchi a caso danno lo stesso avanzamento, errori e stelle', (difficulty, level) => {
    let x = 7;
    const random = (n: number) => (x = (x * 48271) % 2147483647) % n;
    for (let game = 0; game < 100; game++) {
      const oracle = original(level);
      let state = newGame(difficulty);
      const sloppiness = random(20); // da partite senza errori a partite piene di errori
      while (!isDotsWon(state)) {
        const index = random(100) < sloppiness ? random(state.points.length) : state.next;
        oracle.dots[index].onclick();
        state = tapDot(state, index).state;
        expect([state.next, state.errors]).toEqual([oracle.puz.next, oracle.puz.errors]);
        expect(state.next).toBe(oracle.puz.moves);
      }
      expect(dotsStars(state)).toBe(oracle.won[0]);
    }
  });
});

describe('tapDot, aiuto, rimborso', () => {
  test('il punto giusto avanza; uno sbagliato o già unito conta un errore', () => {
    const one = tapDot(newGame(), 0);
    expect([one.outcome, one.state.next, one.state.errors]).toEqual(['right', 1, 0]);
    const again = tapDot(one.state, 0);
    expect([again.outcome, again.state.next, again.state.errors]).toEqual(['wrong', 1, 1]);
    expect(tapDot(one.state, 5).outcome).toBe('wrong');
  });

  test('a partita vinta i tocchi non contano più', () => {
    let s = newGame();
    for (let i = 0; i < s.points.length; i++) s = tapDot(s, i).state;
    expect(isDotsWon(s)).toBe(true);
    expect(tapDot(s, 0)).toEqual({ state: s, outcome: 'ignored' });
    expect(hintDot(s)).toBeNull();
  });

  test('l\'aiuto dà il punto successivo, tre volte al massimo', () => {
    let s = tapDot(newGame(), 0).state;
    for (let n = 1; n <= PUZZLE_HINTS; n++) {
      const hint = hintDot(s)!;
      expect([hint.dot, hint.state.hintsUsed, hint.state.next]).toEqual([1, n, 1]);
      s = hint.state;
    }
    expect(hintDot(s)).toBeNull();
  });

  test('rimborso finché non si è unito nessun punto, anche dopo errori e aiuti', () => {
    const s = tapDot(hintDot(newGame())!.state, 5).state;
    expect(canRefundDots(s)).toBe(true);
    expect(canRefundDots(tapDot(s, 0).state)).toBe(false);
  });
});
