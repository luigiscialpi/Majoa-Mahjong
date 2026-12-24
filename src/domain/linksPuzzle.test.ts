import {
  LINKS_CONFIG,
  LINKS_HINT_MS,
  LINKS_TRIES,
  LINKS_WIN_DELAY_MS,
  LINK_COLORS,
  canRefundLinks,
  connectedCount,
  createLinks,
  dragTo,
  endAt,
  endDrag,
  generateLinks,
  hintLinks,
  isLinksWon,
  linksStars,
  ownerOf,
  startDrag,
  type LinksState,
} from './linksPuzzle';
import type { Rng } from './prng';
import { PUZZLE_HINTS, type PuzzleDifficulty } from './puzzles';

// `buildPairs` dell'originale eseguito su un DOM finto: genera le stesse partite e risponde agli stessi tocchi, così fa da oracolo
const fs: { readFileSync(file: string, encoding: string): string } = jest.requireActual('fs');
const html = fs.readFileSync('reference/majoa-originale/Majoa Mahjong.html', 'utf8');
const source = html.slice(html.indexOf('function buildPairs'), html.indexOf('// ---- Cerca parole ----'));

jest.setTimeout(60_000);

const POOL = Array.from({ length: 28 }, (_, i) => i);
const DIFFICULTIES: readonly PuzzleDifficulty[] = ['easy', 'medium', 'hard'];
const newGame = (difficulty: PuzzleDifficulty = 'easy', seed = 1) => createLinks(difficulty, POOL, seed);

/** Un generatore di numeri tra 0 e 1 ripetibile (LCG), per dare all'originale e al nostro la stessa sequenza. */
const random = (seed: number) => {
  let x = seed;
  return () => ((x = (x * 48271) % 2147483647) - 1) / 2147483646;
};
const rngFrom = (next: () => number) => ({ int: (n: number) => Math.floor(next() * n) }) as unknown as Rng;

type El = { children: El[]; handlers: Record<string, (e: unknown) => void>; style: Record<string, string>; attrs: Record<string, string>; [key: string]: unknown };
const element = (): El => {
  const el = {
    children: [] as El[],
    handlers: {} as El['handlers'],
    style: {},
    attrs: {} as Record<string, string>,
    appendChild(child: El) {
      el.children.push(child);
    },
    addEventListener(type: string, handler: (e: unknown) => void) {
      el.handlers[type] = handler;
    },
    setAttribute(name: string, value: unknown) {
      el.attrs[name] = String(value);
    },
    getAttribute: (name: string) => el.attrs[name],
    closest: () => el,
  };
  return el as unknown as El;
};

function original(level: 1 | 2 | 3, next: () => number) {
  const puz = { errors: 0, moves: 0 } as { errors: number; moves: number; paths: number[][]; conn: number[]; cellOf: Record<number, number>; aidFn: () => unknown };
  const won: number[] = [];
  const body = element();
  const env = {
    puz,
    Math: { floor: Math.floor, abs: Math.abs, min: Math.min, random: next },
    animalPick: (k: number) => POOL.slice(0, k),
    sizeFor: () => 80,
    tileSvg: () => '',
    puzInfo: () => {},
    tx: () => '',
    SND: { match: () => {}, blocked: () => {} },
    starsBy: (e: number, a: number, b: number) => (e <= a ? 3 : e <= b ? 2 : 1),
    puzWin: (stars: number) => won.push(stars),
    document: { createElement: element, elementFromPoint: (x: number) => body.children[0].children[x] ?? null },
  };
  new Function('env', `with (env) { ${source}; return buildPairs; }`)(env)(body, level);
  const grid = body.children[0];
  const event = (type: string, cell = 0) => grid.handlers[type]({ clientX: cell, clientY: 0, preventDefault: () => {} });
  return { puz, won, event };
}

const owners = (s: LinksState) => Array.from({ length: s.size * s.size }, (_, c) => ownerOf(s, c));
const originalOwners = (cellOf: Record<number, number>, n: number) => Array.from({ length: n * n }, (_, c) => cellOf[c]);
const connectedPairs = (s: LinksState) => s.connected.flatMap((c, i) => (c ? [i] : []));

/** La partita nostra con i tracciati dell'originale. */
const fromPaths = (difficulty: PuzzleDifficulty, paths: number[][]): LinksState => ({
  ...newGame(difficulty),
  paths,
  designs: paths.map((_, i) => i),
  drawn: paths.map(() => []),
  connected: paths.map(() => false),
});

describe('le costanti, come nell\'originale', () => {
  test('lati, coppie, colori, prove, stelle e attese', () => {
    const [n, k] = /var n=\[([\d,]+)\]\[r-1\], k=\[([\d,]+)\]\[r-1\]/.exec(source)!.slice(1).map((t) => t.split(',').map(Number));
    expect(n).toEqual(DIFFICULTIES.map((d) => LINKS_CONFIG[d].size));
    expect(k).toEqual(DIFFICULTIES.map((d) => LINKS_CONFIG[d].pairs));
    expect([...(/colors=\[([^\]]+)\]/.exec(source)![1].matchAll(/#[0-9a-f]{6}/g))].map((m) => m[0])).toEqual([...LINK_COLORS]);
    expect(LINKS_TRIES).toBe(Number(/guard\+\+<(\d+)/.exec(source)![1]));
    expect(source).toContain('var st=starsBy(puz.errors,1,4)');
    expect(LINKS_WIN_DELAY_MS).toBe(Number(/puzWin\(st,(\d+)\)/.exec(source)![1]));
    expect(LINKS_HINT_MS).toBe(Number(/function puzAid[\s\S]{0,900}?puzMsg\(r,(\d+)\)/.exec(html)![1]));
  });
});

describe('generazione', () => {
  test.each([['easy', 1], ['medium', 2], ['hard', 3]] as const)('%s: gli stessi tracciati di `buildPairs` a parità di numeri casuali', (difficulty, level) => {
    const { size, pairs } = LINKS_CONFIG[difficulty];
    for (let seed = 1; seed <= 200; seed++) {
      expect(generateLinks(size, pairs, rngFrom(random(seed)))).toEqual(original(level, random(seed)).puz.paths);
    }
  });

  test.each(DIFFICULTIES)('%s: tracciati di almeno 3 caselle accanto, senza sovrapporsi, con gli estremi non accanto', (difficulty) => {
    const { size, pairs } = LINKS_CONFIG[difficulty];
    const dist = (a: number, b: number) => Math.abs((a % size) - (b % size)) + Math.abs(Math.floor(a / size) - Math.floor(b / size));
    for (let seed = 1; seed <= 300; seed++) {
      const s = newGame(difficulty, seed);
      expect(s.paths.length).toBeGreaterThanOrEqual(2);
      expect(s.paths.length).toBeLessThanOrEqual(pairs);
      const cells = s.paths.flat();
      expect(new Set(cells).size).toBe(cells.length);
      for (const path of s.paths) {
        expect(path.length).toBeGreaterThanOrEqual(3);
        expect(dist(path[0], path[path.length - 1])).toBeGreaterThanOrEqual(2);
        path.slice(1).forEach((c, i) => expect(dist(c, path[i])).toBe(1));
      }
      expect(new Set(s.designs).size).toBe(pairs);
    }
  });

  test('stesso seme, stessa partita; pool troppo piccolo, errore', () => {
    expect(newGame('hard', 5)).toEqual(newGame('hard', 5));
    expect(() => createLinks('hard', [1, 2, 3], 1)).toThrow(RangeError);
  });
});

describe('trascinare, come nell\'originale', () => {
  test.each([['easy', 1], ['medium', 2], ['hard', 3]] as const)('%s: 300 sequenze di tocchi a caso danno gli stessi tracciati, coppie, errori e mosse', (difficulty, level) => {
    let connections = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const oracle = original(level, random(seed));
      let state = fromPaths(difficulty, oracle.puz.paths);
      const next = random(seed + 1000);
      const pick = (n: number) => Math.floor(next() * n);
      const n = state.size;
      const ends = state.paths.flatMap((p) => [p[0], p[p.length - 1]]);
      for (let gesture = 0; gesture < 8 && !isLinksWon(state); gesture++) {
        const pair = pick(state.paths.length);
        const follow = next() < 0.6 ? (next() < 0.5 ? state.paths[pair] : [...state.paths[pair]].reverse()) : null;
        const start = follow ? follow[0] : next() < 0.7 ? ends[pick(ends.length)] : pick(n * n);
        oracle.event('pointerdown', start);
        state = startDrag(state, start);
        let last = start;
        const steps = follow ? follow.length + pick(3) : pick(12);
        for (let i = 1; i <= steps; i++) {
          const around = [last - n, last + n, last - 1, last + 1, last];
          const cell = follow && i < follow.length && next() < 0.93 ? follow[i] : next() < 0.85 ? around[pick(5)] : pick(n * n);
          if (cell < 0 || cell >= n * n) continue;
          last = cell;
          oracle.event('pointermove', cell);
          state = dragTo(state, cell);
          expect(owners(state)).toEqual(originalOwners(oracle.puz.cellOf, n));
        }
        oracle.event('pointerup');
        state = endDrag(state).state;
        expect(owners(state)).toEqual(originalOwners(oracle.puz.cellOf, n));
        expect(connectedPairs(state)).toEqual([...oracle.puz.conn].sort((a, b) => a - b));
        expect([state.errors, state.moves]).toEqual([oracle.puz.errors, oracle.puz.moves]);
      }
      connections += connectedCount(state);
      expect(isLinksWon(state)).toBe(oracle.won.length > 0);
      if (oracle.won.length) expect(linksStars(state)).toBe(oracle.won[0]);
    }
    expect(connections).toBeGreaterThan(100); // le sequenze collegano davvero delle coppie
  });

  test('l\'aiuto collega la stessa coppia dell\'originale, cancellando i tracciati che passano di lì', () => {
    for (let seed = 1; seed <= 150; seed++) {
      const oracle = original(3, random(seed));
      let state = fromPaths('hard', oracle.puz.paths);
      const next = random(seed + 5000);
      const n = state.size;
      for (let i = 0; i < 3 && !isLinksWon(state); i++) {
        // prima qualche tracciato a caso, poi l'aiuto
        for (let g = 0; g < 3; g++) {
          const pair = Math.floor(next() * state.paths.length);
          let last = state.paths[pair][0];
          oracle.event('pointerdown', last);
          state = startDrag(state, last);
          for (let k = 0; k < 8; k++) {
            const cell = [last - n, last + n, last - 1, last + 1][Math.floor(next() * 4)];
            if (cell < 0 || cell >= n * n) continue;
            last = cell;
            oracle.event('pointermove', cell);
            state = dragTo(state, cell);
          }
          oracle.event('pointerup');
          state = endDrag(state).state;
        }
        if (isLinksWon(state)) break;
        oracle.puz.aidFn();
        state = hintLinks(state)!;
        expect(owners(state)).toEqual(originalOwners(oracle.puz.cellOf, n));
        expect(connectedPairs(state)).toEqual([...oracle.puz.conn].sort((a, b) => a - b));
        expect(state.errors).toBe(oracle.puz.errors);
      }
    }
  });
});

describe('startDrag, dragTo, endDrag', () => {
  // Griglia 4 × 4 con due coppie note
  const paths = [[0, 1, 2], [4, 8, 9, 10]];
  const base = () => fromPaths('easy', paths);
  const drag = (s: LinksState, cells: number[]) => endDrag(cells.slice(1).reduce(dragTo, startDrag(s, cells[0])));

  test('solo un animale comincia un tracciato; altrove non succede niente', () => {
    const s = base();
    expect(startDrag(s, 5)).toBe(s);
    expect(startDrag(s, 2).dragging).toBe(0);
  });

  test('arrivare al gemello collega la coppia; lasciare prima cancella e conta un errore', () => {
    const ok = drag(base(), [0, 1, 2]);
    expect([ok.outcome, ok.state.connected, ok.state.errors, ok.state.drawn[0]]).toEqual(['connected', [true, false], 0, [0, 1, 2]]);
    const short = drag(base(), [0, 1]);
    expect([short.outcome, short.state.connected, short.state.errors, short.state.drawn[0]]).toEqual(['broken', [false, false], 1, []]);
  });

  test('toccare un animale senza trascinare conta un errore e una mossa', () => {
    const { state, outcome } = drag(base(), [0]);
    expect([outcome, state.errors, state.moves]).toEqual(['broken', 1, 1]);
  });

  test('ricominciare da un animale collegato lo scollega', () => {
    const connected = drag(base(), [0, 1, 2]).state;
    const again = startDrag(connected, 2);
    expect([again.connected[0], again.drawn[0]]).toEqual([false, [2]]);
  });

  test('tornare sulla casella di prima accorcia; non si salta, non si va in diagonale né sull\'animale di un altro', () => {
    const s = startDrag(base(), 0);
    expect(dragTo(dragTo(s, 1), 0).drawn[0]).toEqual([0]);
    for (const cell of [2, 5, 4, -1, 16]) expect(dragTo(s, cell)).toBe(s);
  });

  test('senza trascinare `dragTo` ed `endDrag` non fanno niente; durante, un secondo dito non comincia', () => {
    const s = base();
    expect(dragTo(s, 1)).toBe(s);
    expect(endDrag(s)).toEqual({ state: s, outcome: 'none' });
    const dragging = startDrag(s, 0);
    expect(startDrag(dragging, 4)).toBe(dragging);
  });

  test('si vince con tutte le coppie collegate, e poi non si comincia più', () => {
    const won = drag(drag(base(), [0, 1, 2]).state, [4, 8, 9, 10]).state;
    expect(isLinksWon(won)).toBe(true);
    expect(startDrag(won, 0)).toBe(won);
  });

  test('`endAt` dice di chi è l\'animale', () => {
    expect([0, 2, 4, 10, 1].map((c) => endAt(base(), c))).toEqual([0, 0, 1, 1, undefined]);
  });
});

describe('aiuto, stelle e rimborso', () => {
  const paths = [[0, 1, 2], [4, 8, 9, 10]];
  const base = () => fromPaths('easy', paths);

  test('tre aiuti e non di più; a partita vinta non c\'è niente da fare', () => {
    expect(hintLinks({ ...base(), hintsUsed: PUZZLE_HINTS })).toBeNull();
    const won = hintLinks(hintLinks(base())!)!;
    expect([isLinksWon(won), won.hintsUsed, won.moves, won.errors]).toEqual([true, 2, 0, 0]);
    expect(hintLinks(won)).toBeNull();
  });

  test('un trascinamento in corso si annulla senza lasciare caselle occupate', () => {
    const dragging = dragTo(startDrag(base(), 4), 8);
    const helped = hintLinks(dragging)!;
    expect([helped.dragging, helped.drawn]).toEqual([null, [[0, 1, 2], []]]);
  });

  test('stelle: fino a 1 errore 3, fino a 4 2, poi 1', () => {
    expect([0, 1, 2, 4, 5, 20].map((errors) => linksStars({ ...base(), errors }))).toEqual([3, 3, 2, 2, 1, 1]);
  });

  test('rimborso solo senza trascinamenti e a partita non finita', () => {
    expect(canRefundLinks(base())).toBe(true);
    expect(canRefundLinks(hintLinks(base())!)).toBe(true);
    expect(canRefundLinks(endDrag(startDrag(base(), 0)).state)).toBe(false);
    expect(canRefundLinks(hintLinks(hintLinks(base())!)!)).toBe(false);
  });
});
