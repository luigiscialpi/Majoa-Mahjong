import {
  JARS_CONFIG,
  JARS_ERROR_MS,
  JARS_HINT_MS,
  JARS_PICK_MS,
  JARS_WIN_DELAY_MS,
  JAR_CAPACITY,
  JAR_FILL,
  MIN_MOVES_ONTO,
  SCRAMBLE_ATTEMPTS,
  SCRAMBLE_TRIES,
  SOLVER_NODE_LIMIT,
  STARS_2_FACTOR,
  STARS_3_FACTOR,
  canRefundJars,
  createJars,
  hintJars,
  isJarsWon,
  jarsStars,
  movesOnto,
  searchJars,
  solveJars,
  tapJar,
  undoJar,
  type JarsState,
} from './jarsPuzzle';
import { createRng } from './prng';
import { PUZZLE_HINTS, type PuzzleDifficulty } from './puzzles';

// Le cifre di `buildJars` e le sue funzioni (`jarsSolve`, `movesOnto`) lette dal sorgente dell'originale e usate come oracolo
const fs: { readFileSync(file: string, encoding: string): string } = jest.requireActual('fs');
const html = fs.readFileSync('reference/majoa-originale/Majoa Mahjong.html', 'utf8');
const buildJars = html.slice(html.indexOf('function buildJars'), html.indexOf('// ---- Collega le coppie ----'));
const solveSource = html.slice(html.indexOf('function jarsSolve(jars,cap){'), html.indexOf('function installAids'));
const originalSolve = new Function(`${solveSource}; return jarsSolve;`)() as (jars: number[][], cap: number) => number[] | null;
const movesSource = /function movesOnto\(js\)\{[^\n]*\}/.exec(buildJars)![0];
const originalMovesOnto = new Function('cap', `${movesSource}; return movesOnto;`)(5) as (jars: number[][]) => number;
const nums = (text: string) => text.split(',').map(Number);

jest.setTimeout(60_000);

const POOL = Array.from({ length: 28 }, (_, i) => i);
const DIFFICULTIES: readonly PuzzleDifficulty[] = ['easy', 'medium', 'hard'];
const newGame = (difficulty: PuzzleDifficulty = 'easy', seed = 1) => createJars(difficulty, POOL, seed);
/** Una partita con i barattoli dati e nient'altro di nuovo. */
const withJars = (jars: number[][], extra: Partial<JarsState> = {}): JarsState => ({ ...newGame('easy'), kinds: jars.length, jars, par: 10, ...extra });
const total = (s: JarsState) => s.jars.reduce((n, j) => n + j.length, 0);
/** Una partita ordinata con un po' di mosse casuali, per provare il solutore senza aspettare le 60000 ricerche. */
function walk(difficulty: PuzzleDifficulty, seed: number, steps: number): number[][] {
  const rng = createRng(seed);
  const kinds = JARS_CONFIG[difficulty].kinds;
  const jars: number[][] = Array.from({ length: kinds + 2 }, (_, i) => (i < kinds ? Array<number>(JAR_FILL).fill(i) : []));
  for (let n = 0, tries = 0; n < steps && tries++ < 5000; ) {
    const b = rng.int(jars.length);
    const a = rng.int(jars.length);
    if (a === b || !jars[b].length || jars[a].length >= JAR_CAPACITY) continue;
    const from = jars[b];
    if (!(from.length === 1 || from[from.length - 1] === from[from.length - 2])) continue;
    jars[a].push(from.pop()!);
    n++;
  }
  return jars;
}

describe('le costanti, come nell\'originale', () => {
  test('specie, mosse del rimescolamento, capacità e animali per specie', () => {
    expect(nums(/kinds=\[([\d,]+)\]\[r-1\]/.exec(buildJars)![1])).toEqual(DIFFICULTIES.map((d) => JARS_CONFIG[d].kinds));
    expect(nums(/want=\[([\d,]+)\]\[r-1\]/.exec(buildJars)![1])).toEqual(DIFFICULTIES.map((d) => JARS_CONFIG[d].scramble));
    expect(Number(/cap=(\d+)/.exec(buildJars)![1])).toBe(JAR_CAPACITY);
    expect(buildJars).toContain('nj=kinds+2');
    expect(buildJars).toContain('jars.push(i<kinds?[i,i,i,i]:[])');
    expect(JAR_FILL).toBe(4);
    expect(DIFFICULTIES.map((d) => JARS_CONFIG[d].kinds)).toEqual([3, 4, 6]);
  });

  test('rimescolamento: 6000 prove, almeno 3 mosse su animali uguali, al più 80 tentativi', () => {
    expect(SCRAMBLE_TRIES).toBe(Number(/tries\+\+<(\d+)/.exec(buildJars)![1]));
    expect(MIN_MOVES_ONTO).toBe(Number(/movesOnto\(jars\)<(\d+)&&att<(\d+)/.exec(buildJars)![1]));
    expect(SCRAMBLE_ATTEMPTS).toBe(Number(/movesOnto\(jars\)<\d+&&att<(\d+)/.exec(buildJars)![1]));
  });

  test('stelle a 1,3 e 2,2 volte il riferimento (nell\'originale le mosse del rimescolamento), esito dopo 400 ms', () => {
    expect(buildJars).toContain('var st=puz.moves<=puz.par*1.3?3:(puz.moves<=puz.par*2.2?2:1)');
    expect([STARS_3_FACTOR, STARS_2_FACTOR]).toEqual([1.3, 2.2]);
    expect(JARS_WIN_DELAY_MS).toBe(Number(/puzWin\(st,(\d+)\)/.exec(buildJars)![1]));
  });

  test('messaggi di 2200 e 2600 ms, aiuto di 3200 ms, ricerca di 60000 stati', () => {
    expect(JARS_PICK_MS).toBe(Number(/tx\('jarsPick'\),(\d+)/.exec(buildJars)![1]));
    expect(JARS_PICK_MS).toBe(Number(/tx\('jarsEmpty'\),(\d+)/.exec(buildJars)![1]));
    expect(JARS_ERROR_MS).toBe(Number(/tx\('jarsFull'\),(\d+)/.exec(buildJars)![1]));
    expect(JARS_ERROR_MS).toBe(Number(/tx\('jarsDiff'\),(\d+)/.exec(buildJars)![1]));
    expect(JARS_HINT_MS).toBe(Number(/flash\(js\[mv\[0\]\],'hintA',(\d+)\)/.exec(html)![1]));
    expect(SOLVER_NODE_LIMIT).toBe(Number(/nodes\+\+<(\d+)/.exec(solveSource)![1]));
  });

  test('annullare non tocca le mosse e il rimborso c\'è solo senza mosse', () => {
    const undo = /un\.onclick=function\(\)\{[^}]*\}/.exec(buildJars)![0];
    expect(undo).not.toContain('moves');
    expect(html).toMatch(/puz&&!puz\.won&&puz\.moves===0\)\{prog\.coins=\(prog\.coins\|\|0\)\+PUZ_COST/);
  });
});

describe('createJars', () => {
  test.each(DIFFICULTIES)('%s: ogni specie ha 4 animali, nessun barattolo è oltre i 5 e ci sono 2 barattoli in più delle specie', (difficulty) => {
    const { kinds } = JARS_CONFIG[difficulty];
    for (let seed = 1; seed <= 100; seed++) {
      const s = newGame(difficulty, seed);
      expect(s.jars).toHaveLength(kinds + 2);
      expect(total(s)).toBe(kinds * JAR_FILL);
      expect(s.jars.every((j) => j.length <= JAR_CAPACITY)).toBe(true);
      for (let kind = 0; kind < kinds; kind++) expect(s.jars.flat().filter((x) => x === kind)).toHaveLength(JAR_FILL);
      expect(s.par).toBeGreaterThan(0);
      expect(movesOnto(s.jars)).toBeGreaterThanOrEqual(MIN_MOVES_ONTO);
      expect([s.moves, s.hintsUsed, s.selected, s.history]).toEqual([0, 0, null, []]);
    }
  });

  test.each(DIFFICULTIES)('%s: specie con animali diversi del pool', (difficulty) => {
    const { kinds } = JARS_CONFIG[difficulty];
    for (let seed = 1; seed <= 100; seed++) {
      const s = newGame(difficulty, seed);
      expect(new Set(s.designs).size).toBe(kinds);
      expect(s.designs.every((d) => POOL.includes(d))).toBe(true);
      expect(isJarsWon(s)).toBe(false);
    }
  });

  test('stesso seme, stessa partita; semi diversi, partite diverse', () => {
    expect(newGame('hard', 7)).toEqual(newGame('hard', 7));
    expect(new Set(Array.from({ length: 50 }, (_, i) => JSON.stringify(newGame('medium', i + 1)))).size).toBe(50);
  });

  test('con meno animali di quante specie dà un errore chiaro', () => {
    expect(() => createJars('hard', POOL.slice(0, 5), 1)).toThrow(RangeError);
  });

  test('è risolvibile: l\'originale (e il nostro) ne trova la prima mossa', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const s = newGame('easy', seed);
      expect(solveJars(s.jars)).toEqual(originalSolve(s.jars as number[][], JAR_CAPACITY));
      expect(solveJars(s.jars)).not.toBeNull();
    }
  });
});

/** Le mosse che servono davvero, al minimo (ricerca in ampiezza): per controllare che il riferimento non sia più corto del possibile. */
function shortest(jars: readonly (readonly number[])[]): number {
  const solved = (st: number[][]) => st.every((j) => j.length === 0 || (j.length === JAR_FILL && j.every((x) => x === j[0])));
  const key = (st: number[][]) => st.map((j) => j.join('')).sort().join('|');
  let frontier = [jars.map((j) => [...j])];
  const seen = new Set([key(frontier[0])]);
  for (let depth = 0; frontier.length; depth++) {
    if (frontier.some(solved)) return depth;
    const next: number[][][] = [];
    for (const st of frontier) {
      st.forEach((from, a) =>
        st.forEach((to, b) => {
          if (a === b || !from.length || to.length >= JAR_CAPACITY || (to.length && to[to.length - 1] !== from[from.length - 1])) return;
          const ns = st.map((j) => [...j]);
          ns[b].push(ns[a].pop()!);
          if (!seen.has(key(ns))) (seen.add(key(ns)), next.push(ns));
        }),
      );
    }
    frontier = next;
  }
  return -1;
}

describe('il riferimento delle stelle: la soluzione del solutore', () => {
  test.each(DIFFICULTIES)('%s: `par` è la lunghezza della soluzione trovata sulla partita', (difficulty) => {
    for (let seed = 1; seed <= 60; seed++) {
      const s = newGame(difficulty, seed);
      expect(s.par).toBe(searchJars(s.jars)!.length);
    }
  });

  test('non è il numero delle mosse del rimescolamento: in Difficile è molto sotto le 100', () => {
    const pars = Array.from({ length: 100 }, (_, i) => newGame('hard', i + 1).par);
    expect(Math.max(...pars)).toBeLessThan(30);
    expect(Math.min(...pars)).toBeGreaterThanOrEqual(3);
  });

  test('non è più corto della soluzione più breve possibile (Facile e Medio)', () => {
    for (const difficulty of ['easy', 'medium'] as const) {
      for (let seed = 1; seed <= 15; seed++) {
        const s = newGame(difficulty, seed);
        expect(s.par).toBeGreaterThanOrEqual(shortest(s.jars));
      }
    }
  });

  test('se il solutore non trova niente nel suo limite resta il riferimento dell\'originale, le mosse del rimescolamento', () => {
    // con un solo stato concesso il solutore non trova nulla: `par` diventa quello delle mosse fatte, anche 100 in Difficile
    const fallback = Array.from({ length: 20 }, (_, i) => createJars('hard', POOL, i + 1, 1));
    fallback.forEach((s, i) => expect(s.jars).toEqual(newGame('hard', i + 1).jars));
    expect(Math.max(...fallback.map((s) => s.par))).toBe(100);
    expect(fallback.filter((s, i) => s.par !== newGame('hard', i + 1).par).length).toBeGreaterThan(10);
  });

  test('la lunghezza è quella delle mosse: 0 se è già risolto, 1 con una mossa sola da fare', () => {
    expect(searchJars([[0, 0, 0, 0], []])).toEqual({ first: null, length: 0 });
    expect(searchJars([[0, 0, 0], [0], []])).toEqual({ first: [1, 0], length: 1 });
  });
});

describe('movesOnto', () => {
  test('conta come l\'originale su partite a caso', () => {
    for (const difficulty of DIFFICULTIES) {
      for (let seed = 1; seed <= 40; seed++) {
        const jars = walk(difficulty, seed, 20 + seed);
        expect(movesOnto(jars)).toBe(originalMovesOnto(jars));
      }
    }
  });
});

describe('tapJar', () => {
  const base = () => withJars([[0, 1], [1, 1], [2, 2, 0, 0, 1], [], [2]]);

  test('il primo tocco sceglie un barattolo con degli animali', () => {
    const { state, outcome } = tapJar(base(), 0);
    expect([outcome, state.selected, state.moves]).toEqual(['picked', 0, 0]);
  });

  test('un barattolo vuoto non si sceglie e non cambia niente', () => {
    const s = base();
    const { state, outcome } = tapJar(s, 3);
    expect(outcome).toBe('empty');
    expect(state).toBe(s);
  });

  test('toccare ancora lo stesso barattolo annulla la scelta senza muovere', () => {
    const { state, outcome } = tapJar(tapJar(base(), 0).state, 0);
    expect([outcome, state.selected, state.moves, state.jars]).toEqual(['cancelled', null, 0, base().jars]);
  });

  test('sposta l\'animale in cima su uno vuoto o con lo stesso animale in cima e conta una mossa', () => {
    const toSame = tapJar(tapJar(base(), 0).state, 1);
    expect([toSame.outcome, toSame.state.jars[0], toSame.state.jars[1], toSame.state.moves, toSame.state.selected, toSame.state.history]).toEqual(['moved', [0], [1, 1, 1], 1, null, [[0, 1]]]);
    const toEmpty = tapJar(tapJar(base(), 4).state, 3);
    expect([toEmpty.outcome, toEmpty.state.jars[3], toEmpty.state.jars[4]]).toEqual(['moved', [2], []]);
  });

  test('su un animale diverso: «different», la scelta finisce e non si muove', () => {
    const { state, outcome } = tapJar(tapJar(base(), 0).state, 4);
    expect([outcome, state.selected, state.moves, state.jars]).toEqual(['different', null, 0, base().jars]);
  });

  test('su un barattolo pieno: «full», anche se l\'animale in cima sarebbe uguale', () => {
    const { state, outcome } = tapJar(tapJar(base(), 0).state, 2);
    expect([outcome, state.moves]).toEqual(['full', 0]);
    const same = tapJar(tapJar(withJars([[1], [0, 0, 0, 0, 1]]), 0).state, 1);
    expect(same.outcome).toBe('full');
  });

  test('un barattolo fuori dalla partita non fa niente', () => {
    expect(tapJar(base(), 9).state.jars).toEqual(base().jars);
  });

  test('se la scelta è rimasta su un barattolo svuotato dall\'annulla, la scelta finisce e non si sposta niente', () => {
    // L'originale qui spostava un valore inesistente: si sceglie il barattolo in cui è appena finito un animale e si annulla quella mossa
    const moved = tapJar(tapJar(withJars([[0, 0], [], []]), 0).state, 1).state;
    const undone = undoJar(tapJar(moved, 1).state);
    expect([undone.selected, undone.jars[1]]).toEqual([1, []]);
    const { state, outcome } = tapJar(undone, 0);
    expect([outcome, state.selected, state.moves, state.jars]).toEqual(['empty', null, 1, [[0, 0], [], []]]);
  });
});

describe('undoJar', () => {
  test('rimette l\'animale e toglie la mossa dalla cronologia, ma non dal conto delle mosse', () => {
    const moved = tapJar(tapJar(withJars([[0, 1], [1, 1], [], []]), 0).state, 1).state;
    expect(moved.jars).toEqual([[0], [1, 1, 1], [], []]);
    const undone = undoJar(moved);
    expect([undone.jars, undone.history, undone.moves]).toEqual([[[0, 1], [1, 1], [], []], [], 1]);
  });

  test('senza mosse non fa niente e lo stato è lo stesso', () => {
    const s = withJars([[0], []]);
    expect(undoJar(s)).toBe(s);
  });

  test('non cambia la scelta in corso', () => {
    const moved = tapJar(tapJar(withJars([[0, 1], [1, 1], [], []]), 0).state, 1).state;
    expect(undoJar({ ...moved, selected: 2 }).selected).toBe(2);
  });

  test('si annulla tutta la partita, mossa per mossa', () => {
    let s = newGame('medium', 4);
    const start = s.jars;
    for (let n = 0; n < 30 && s.history.length < 12; n++) {
      const from = n % s.jars.length;
      const to = (n * 7 + 3) % s.jars.length;
      s = tapJar(tapJar(s, from).state, to).state;
    }
    expect(s.history.length).toBeGreaterThan(0);
    while (s.history.length) s = undoJar(s);
    expect(s.jars).toEqual(start);
  });
});

describe('vittoria', () => {
  test('ogni barattolo vuoto o con 4 animali uguali', () => {
    expect(isJarsWon(withJars([[0, 0, 0, 0], [1, 1, 1, 1], [], []]))).toBe(true);
  });

  test('tre animali uguali non bastano, né 4 diversi, né 5 con uno estraneo', () => {
    expect(isJarsWon(withJars([[0, 0, 0], [0], []]))).toBe(false);
    expect(isJarsWon(withJars([[0, 0, 0, 1], [1, 1, 1, 0]]))).toBe(false);
    expect(isJarsWon(withJars([[0, 0, 0, 0, 1], [1, 1, 1], []]))).toBe(false);
  });

  test('l\'ultima mossa vince', () => {
    const s = withJars([[0, 0, 0], [0], []]);
    expect(isJarsWon(s)).toBe(false);
    expect(isJarsWon(tapJar(tapJar(s, 1).state, 0).state)).toBe(true);
  });
});

describe('stelle', () => {
  const at = (moves: number, par: number) => jarsStars({ ...newGame('easy'), moves, par });

  test('fino a 1,3 volte il riferimento 3, fino a 2,2 volte 2, oltre 1', () => {
    // con 20 mosse: 20 × 1,3 = 26 e 20 × 2,2 = 44
    expect([1, 26, 27, 44, 45, 200].map((m) => at(m, 20))).toEqual([3, 3, 2, 2, 1, 1]);
  });

  test('i limiti si ricalcolano con il riferimento di ogni partita', () => {
    expect([at(33, 26), at(34, 26), at(57, 26), at(58, 26)]).toEqual([3, 2, 2, 1]);
  });
});

describe('rimborso', () => {
  test('solo senza mosse e a partita non finita; scegliere, annullare o un aiuto non contano', () => {
    const s = withJars([[0, 1], [1], [], []]);
    expect(canRefundJars(s)).toBe(true);
    expect(canRefundJars(tapJar(s, 0).state)).toBe(true);
    expect(canRefundJars(hintJars(s)!.state)).toBe(true);
    expect(canRefundJars(tapJar(tapJar(s, 0).state, 1).state)).toBe(false);
    // annullare la mossa non la toglie dal conto: la ✨ resta pagata
    expect(canRefundJars(undoJar(tapJar(tapJar(s, 0).state, 1).state))).toBe(false);
    expect(canRefundJars(withJars([[0, 0, 0, 0], []]))).toBe(false);
  });
});

describe('hintJars', () => {
  test('dà la prima mossa della soluzione e consuma un aiuto', () => {
    const s = newGame('easy', 2);
    const hint = hintJars(s)!;
    expect(hint.state.hintsUsed).toBe(1);
    expect(hint.move).toEqual(originalSolve(s.jars as number[][], JAR_CAPACITY));
    const [from, to] = hint.move!;
    expect(tapJar(tapJar(s, from).state, to).outcome).toBe('moved');
  });

  test('dopo tre aiuti non ce ne sono più', () => {
    let s = newGame('easy', 2);
    for (let n = 0; n < PUZZLE_HINTS; n++) s = hintJars(s)!.state;
    expect(hintJars(s)).toBeNull();
  });

  test('a partita vinta non c\'è niente da mostrare', () => {
    expect(hintJars(withJars([[0, 0, 0, 0], [1, 1, 1, 1], [], []]))).toBeNull();
  });

  test('se da qui non trova soluzioni consuma l\'aiuto lo stesso e non dà la mossa', () => {
    // due specie con un animale in più dello spazio: nessuna mossa porta alla fine
    const stuck = withJars([[0, 0, 0, 1, 1], [1, 1, 0, 0, 0], [0, 1, 0, 1, 0], [1, 0, 1, 0, 1]]);
    expect(solveJars(stuck.jars)).toBeNull();
    const hint = hintJars(stuck)!;
    expect([hint.move, hint.state.hintsUsed]).toEqual([null, 1]);
  });
});

describe('solveJars come jarsSolve dell\'originale', () => {
  test.each(DIFFICULTIES)('%s: la stessa mossa su partite a mezza strada e a inizio gioco', (difficulty) => {
    const cases = [
      ...[2, 5, 9, 14].flatMap((steps) => [1, 2, 3, 4, 5].map((seed) => walk(difficulty, seed * 100 + steps, steps))),
      ...Array.from({ length: 30 }, (_, i) => newGame(difficulty, i + 1).jars as number[][]),
      ...Array.from({ length: 30 }, (_, i) => walk(difficulty, 700 + i, 25 + i)),
    ];
    for (const jars of cases) expect(solveJars(jars)).toEqual(originalSolve(jars, JAR_CAPACITY));
  });

  test('già risolto: `[]`', () => {
    const solved = [[0, 0, 0, 0], [1, 1, 1, 1], [], []];
    expect(solveJars(solved)).toEqual([]);
    expect(originalSolve(solved, JAR_CAPACITY)).toEqual([]);
  });

  test('con il limite di stati basso si ferma e dà `null`, come l\'originale che si ferma a 60000', () => {
    const s = newGame('hard', 1);
    expect(solveJars(s.jars, 5)).toBeNull();
  });
});
