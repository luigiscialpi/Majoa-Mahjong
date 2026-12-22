import {
  MAZE_HINT_MS,
  MAZE_HINT_STEPS,
  MAZE_SIZES,
  MAZE_STARS_2_RATIO,
  MAZE_STARS_3_RATIO,
  MAZE_WIN_DELAY_MS,
  canRefundMaze,
  canStep,
  carveMaze,
  createMaze,
  directionTarget,
  hintMaze,
  isMazeWon,
  mazeGoal,
  mazeStars,
  shortestPath,
  stepMaze,
  type MazeState,
} from './mazePuzzle';
import { createRng } from './prng';
import { PUZZLE_HINTS } from './puzzles';

// I valori di `buildMaze` e dell'aiuto, letti dal sorgente dell'originale
const fs: { readFileSync(file: string, encoding: string): string } = jest.requireActual('fs');
const html = fs.readFileSync('reference/majoa-originale/Majoa Mahjong.html', 'utf8');
const buildMaze = html.slice(html.indexOf('function buildMaze'), html.indexOf('function buildMaze') + 5000);
const mazeAid = html.slice(html.indexOf("if(k==='maze')puz.aidFn"), html.indexOf("if(k==='maze')puz.aidFn") + 1600);

const POOL = [3, 8, 12, 21, 30];
const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);
const SIZES = [5, 7, 9];

/** I passaggi aperti tra caselle accanto, ognuno una volta sola (verso destra e verso il basso). */
function passages(walls: ReturnType<typeof carveMaze>, size: number): number {
  let count = 0;
  walls.forEach((cell, c) => {
    if (c % size < size - 1 && !cell.right) count++;
    if (Math.floor(c / size) < size - 1 && !cell.bottom) count++;
  });
  return count;
}

describe('le costanti, come nell\'originale', () => {
  test('lato 5, 7 e 9 per Facile, Medio e Difficile', () => {
    expect(/var n=\[(\d+),(\d+),(\d+)\]\[r-1\]/.exec(buildMaze)!.slice(1).map(Number)).toEqual([MAZE_SIZES.easy, MAZE_SIZES.medium, MAZE_SIZES.hard]);
    expect(MAZE_SIZES).toEqual({ easy: 5, medium: 7, hard: 9 });
  });

  test('stelle: 1,3 volte il percorso più breve, il doppio e 350 ms prima dell\'esito', () => {
    const [three, two, delay] = /puz\.moves<=puz\.short\*([\d.]+)\?3:\(puz\.moves<=puz\.short\*(\d+)\?2:1\); puzWin\(st,(\d+)\)/.exec(buildMaze)!.slice(1);
    expect([MAZE_STARS_3_RATIO, MAZE_STARS_2_RATIO, MAZE_WIN_DELAY_MS]).toEqual([Number(three), Number(two), Number(delay)]);
  });

  test('aiuto: le prossime 4 caselle, evidenziate per 3000 ms', () => {
    // `path.slice(1, 5)`: dalla casella dopo quella di adesso fino alla quinta, cioè 4 caselle
    const [end, ms] = /path\.slice\(1,(\d+)\)\.forEach\(function\(c\)\{flash\(els\[c\],'hintA',(\d+)\)/.exec(mazeAid)!.slice(1);
    expect([1 + MAZE_HINT_STEPS, MAZE_HINT_MS]).toEqual([Number(end), Number(ms)]);
  });

  test('le frecce dell\'originale vanno su, a sinistra, a destra e giù di una casella o di una riga', () => {
    expect(buildMaze).toContain("[['↑',-n],['←',-1],['→',1],['↓',n]]");
    const state = createMaze('easy', POOL, 1);
    expect(['up', 'left', 'right', 'down'].map((d) => directionTarget({ ...state, position: 12 }, d as never) - 12)).toEqual([-5, -1, 1, 5]);
  });
});

describe('carveMaze', () => {
  test.each(SIZES)('lato %i: un labirinto perfetto, tutte le caselle raggiungibili con un solo passaggio in più di quelle da collegare', (size) => {
    for (const seed of SEEDS) {
      const walls = carveMaze(size, createRng(seed));
      expect(walls).toHaveLength(size * size);
      expect(passages(walls, size)).toBe(size * size - 1);
      const seen = new Set<number>([0]);
      const stack = [0];
      while (stack.length) {
        const c = stack.pop()!;
        for (const n of [c - size, c + size, c - 1, c + 1]) if (!seen.has(n) && canStep(walls, size, c, n)) (seen.add(n), stack.push(n));
      }
      expect(seen.size).toBe(size * size);
    }
  });

  test.each(SIZES)('lato %i: il bordo ha tutti i muri e i muri tra due caselle sono gli stessi da tutte e due le parti', (size) => {
    for (const seed of SEEDS) {
      const walls = carveMaze(size, createRng(seed));
      walls.forEach((cell, c) => {
        const x = c % size;
        const y = Math.floor(c / size);
        if (y === 0) expect(cell.top).toBe(true);
        if (y === size - 1) expect(cell.bottom).toBe(true);
        if (x === 0) expect(cell.left).toBe(true);
        if (x === size - 1) expect(cell.right).toBe(true);
        if (x < size - 1) expect(cell.right).toBe(walls[c + 1].left);
        if (y < size - 1) expect(cell.bottom).toBe(walls[c + size].top);
      });
    }
  });

  test('stesso seme, stesso labirinto; semi diversi ne danno di diversi', () => {
    expect(carveMaze(7, createRng(5))).toEqual(carveMaze(7, createRng(5)));
    const distinct = new Set(SEEDS.map((seed) => JSON.stringify(carveMaze(7, createRng(seed)))));
    expect(distinct.size).toBeGreaterThan(30);
  });
});

describe('canStep', () => {
  const state = createMaze('easy', POOL, 4);
  const { walls, size } = state;

  test('si va solo in una casella accanto e senza muro in mezzo', () => {
    for (let c = 0; c < size * size; c++) {
      for (let to = -1; to <= size * size; to++) {
        const x = c % size;
        const y = Math.floor(c / size);
        const nx = to % size;
        const ny = Math.floor(to / size);
        const adjacent = to >= 0 && to < size * size && Math.abs(nx - x) + Math.abs(ny - y) === 1;
        const wall = to === c - size ? walls[c].top : to === c + size ? walls[c].bottom : to === c - 1 ? walls[c].left : to === c + 1 ? walls[c].right : true;
        expect(canStep(walls, size, c, to)).toBe(adjacent && !wall);
      }
    }
  });

  test('a capo riga non si passa: l\'ultima casella di una riga non porta alla prima della dopo', () => {
    const open = Array.from({ length: 25 }, () => ({ top: false, right: false, bottom: false, left: false }));
    expect(canStep(open, 5, 4, 5)).toBe(false);
    expect(canStep(open, 5, 5, 4)).toBe(false);
    expect(canStep(open, 5, 0, 5)).toBe(true);
    expect(canStep(open, 5, 0, -5)).toBe(false);
  });

  test('una casella che non esiste non porta da nessuna parte', () => {
    expect(canStep(walls, size, -1, 0)).toBe(false);
    expect(canStep(walls, size, size * size, 0)).toBe(false);
  });
});

describe('shortestPath', () => {
  test.each(SIZES)('lato %i: dall\'inizio alla stella, caselle accanto e senza muri, ed è l\'unico percorso del labirinto', (size) => {
    for (const seed of SEEDS) {
      const walls = carveMaze(size, createRng(seed));
      const path = shortestPath(walls, size, 0);
      expect(path[0]).toBe(0);
      expect(path[path.length - 1]).toBe(mazeGoal(size));
      for (let i = 0; i + 1 < path.length; i++) expect(canStep(walls, size, path[i], path[i + 1])).toBe(true);
      expect(new Set(path).size).toBe(path.length);
      expect(path.length - 1).toBeGreaterThanOrEqual(2 * (size - 1));
      let found = 0;
      const walk = (cell: number, from: number) => {
        if (cell === mazeGoal(size)) return void found++;
        for (const next of [cell - size, cell + size, cell - 1, cell + 1]) if (next !== from && canStep(walls, size, cell, next)) walk(next, cell);
      };
      walk(0, -1);
      expect(found).toBe(1);
    }
  });

  test('da un\'altra casella parte da lì, e dalla stella è lunga uno', () => {
    const { walls, size } = createMaze('medium', POOL, 9);
    const path = shortestPath(walls, size, 0);
    expect(shortestPath(walls, size, path[3])).toEqual(path.slice(3));
    expect(shortestPath(walls, size, mazeGoal(size))).toEqual([mazeGoal(size)]);
  });

  test('senza un passaggio non c\'è percorso', () => {
    const closed = Array.from({ length: 9 }, () => ({ top: true, right: true, bottom: true, left: true }));
    expect(shortestPath(closed, 3, 0)).toEqual([]);
  });
});

describe('createMaze', () => {
  test('una partita nuova: all\'inizio, nessuna mossa né aiuto, un animale della scorta', () => {
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      const state = createMaze(difficulty, POOL, 7);
      expect(state).toMatchObject({ difficulty, size: MAZE_SIZES[difficulty], position: 0, moves: 0, hintsUsed: 0 });
      expect(state.walls).toHaveLength(state.size ** 2);
      expect(POOL).toContain(state.design);
      expect(state.shortest).toBe(shortestPath(state.walls, state.size, 0).length - 1);
      expect(isMazeWon(state)).toBe(false);
    }
  });

  test('stesso seme, stessa partita', () => {
    expect(createMaze('hard', POOL, 11)).toEqual(createMaze('hard', POOL, 11));
  });

  test('l\'animale cambia da una partita all\'altra', () => {
    expect(new Set(SEEDS.map((seed) => createMaze('easy', POOL, seed).design)).size).toBeGreaterThan(2);
  });

  test('la scorta data non cambia', () => {
    const pool = [...POOL];
    createMaze('easy', pool, 3);
    expect(pool).toEqual(POOL);
  });
});

/** Fa tutto il percorso giusto, una casella alla volta. */
function solve(state: MazeState): MazeState {
  let current = state;
  for (const cell of shortestPath(state.walls, state.size, state.position).slice(1)) current = stepMaze(current, cell);
  return current;
}

describe('stepMaze', () => {
  test('una mossa valida sposta l\'animale e conta una mossa', () => {
    const state = createMaze('easy', POOL, 2);
    const [, next] = shortestPath(state.walls, state.size, 0);
    const moved = stepMaze(state, next);
    expect(moved).toMatchObject({ position: next, moves: 1 });
    expect(moved.walls).toBe(state.walls);
  });

  test('un muro, una casella lontana, quella di prima o fuori dal labirinto non cambiano niente e non contano', () => {
    const state = createMaze('easy', POOL, 2);
    for (const to of [state.size, 1, 12, 0, -1, 25, 1000]) {
      if (canStep(state.walls, state.size, 0, to)) continue;
      expect(stepMaze(state, to)).toBe(state);
    }
  });

  test('tornare indietro conta come una mossa', () => {
    const state = createMaze('easy', POOL, 2);
    const [, next] = shortestPath(state.walls, state.size, 0);
    expect(stepMaze(stepMaze(state, next), 0)).toMatchObject({ position: 0, moves: 2 });
  });

  test('alla stella ci si ferma: niente più mosse', () => {
    const won = solve(createMaze('easy', POOL, 5));
    expect(isMazeWon(won)).toBe(true);
    const back = shortestPath(won.walls, won.size, 0).slice(-2)[0];
    expect(stepMaze(won, back)).toBe(won);
  });

  test('a capo riga: l\'ultima casella di una riga non porta alla prima della dopo', () => {
    const open = Array.from({ length: 25 }, () => ({ top: false, right: false, bottom: false, left: false }));
    const state: MazeState = { ...createMaze('easy', POOL, 1), walls: open, position: 4, moves: 0 };
    expect(stepMaze(state, 5)).toBe(state);
    expect(directionTarget(state, 'right')).toBe(5);
  });
});

describe('mazeStars', () => {
  test.each([
    [10, 10, 3],
    [10, 13, 3],
    [10, 14, 2],
    [10, 20, 2],
    [10, 21, 1],
    [8, 10, 3],
    [8, 11, 2],
    [8, 16, 2],
    [8, 17, 1],
    [1, 1, 3],
  ])('percorso breve di %i e %i mosse: %i stelle', (shortest, moves, stars) => {
    expect(mazeStars(moves, shortest)).toBe(stars);
  });

  test('chi fa il percorso giusto prende 3 stelle in ogni difficoltà', () => {
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      for (const seed of [1, 2, 3]) {
        const won = solve(createMaze(difficulty, POOL, seed));
        expect(won.moves).toBe(won.shortest);
        expect(mazeStars(won.moves, won.shortest)).toBe(3);
      }
    }
  });
});

describe('hintMaze', () => {
  test('dà le prossime 4 caselle del percorso giusto e consuma un aiuto, senza muovere niente', () => {
    const state = createMaze('medium', POOL, 6);
    const hint = hintMaze(state)!;
    expect(hint.path).toEqual(shortestPath(state.walls, state.size, 0).slice(1, 5));
    expect(hint.path).toHaveLength(MAZE_HINT_STEPS);
    expect(hint.state).toEqual({ ...state, hintsUsed: 1 });
    expect(hint.state.walls).toBe(state.walls);
  });

  test('si calcola da dove si è, anche dopo aver sbagliato strada', () => {
    const state = createMaze('medium', POOL, 6);
    const route = shortestPath(state.walls, state.size, 0);
    let current = stepMaze(state, route[1]);
    const side = [route[1] - 1, route[1] + 1, route[1] - state.size, route[1] + state.size].find((c) => c !== 0 && c !== route[2] && canStep(current.walls, current.size, route[1], c));
    if (side !== undefined) current = stepMaze(current, side);
    expect(hintMaze(current)!.path).toEqual(shortestPath(current.walls, current.size, current.position).slice(1, 5));
  });

  test('vicino alla stella le caselle sono meno di 4', () => {
    const state = createMaze('easy', POOL, 8);
    const route = shortestPath(state.walls, state.size, 0);
    let current = state;
    for (const cell of route.slice(1, -2)) current = stepMaze(current, cell);
    expect(hintMaze(current)!.path).toEqual(route.slice(-2));
  });

  test('sono tre, poi basta', () => {
    expect(PUZZLE_HINTS).toBe(3);
    let state = createMaze('easy', POOL, 4);
    for (let n = 1; n <= PUZZLE_HINTS; n++) {
      const hint = hintMaze(state)!;
      expect(hint.state.hintsUsed).toBe(n);
      state = hint.state;
    }
    expect(hintMaze(state)).toBeNull();
  });

  test('alla stella non c\'è niente da indicare e l\'aiuto non si consuma', () => {
    const won = solve(createMaze('easy', POOL, 4));
    expect(hintMaze(won)).toBeNull();
    expect(won.hintsUsed).toBe(0);
  });
});

describe('canRefundMaze', () => {
  test('la ✨ torna solo se non si è fatta nessuna mossa, anche dopo un aiuto', () => {
    const state = createMaze('easy', POOL, 3);
    expect(canRefundMaze(state)).toBe(true);
    expect(canRefundMaze(hintMaze(state)!.state)).toBe(true);
    expect(canRefundMaze(stepMaze(state, shortestPath(state.walls, state.size, 0)[1]))).toBe(false);
  });

  test('a partita vinta no', () => {
    expect(canRefundMaze(solve(createMaze('easy', POOL, 3)))).toBe(false);
  });
});
