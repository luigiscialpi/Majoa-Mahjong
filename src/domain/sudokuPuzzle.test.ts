import {
  SUDOKU_BLANKS,
  SUDOKU_ERROR_MS,
  SUDOKU_WIN_DELAY_MS,
  canRefundSudoku,
  countSolutions,
  createSudoku,
  hintSudoku,
  isSudokuWon,
  placeValue,
  selectCell,
  sudokuStars,
  type SudokuState,
} from './sudokuPuzzle';

const POOL = Array.from({ length: 28 }, (_, i) => i);
const DIFFICULTIES = ['easy', 'medium', 'hard'] as const;

/** Ogni riga, colonna e quadrato 2×2 ha i valori 0-3 una volta sola. */
function isValidSolution(s: readonly number[]): boolean {
  const groups: number[][] = [];
  for (let k = 0; k < 4; k++) {
    groups.push([0, 1, 2, 3].map((j) => k * 4 + j)); // riga
    groups.push([0, 1, 2, 3].map((j) => j * 4 + k)); // colonna
    const br = (k >> 1) * 2;
    const bc = (k & 1) * 2;
    groups.push([0, 1, 2, 3].map((j) => (br + (j >> 1)) * 4 + bc + (j & 1))); // quadrato
  }
  return groups.every((cells) => [...cells.map((i) => s[i])].sort().join() === '0,1,2,3');
}

const firstBlank = (s: SudokuState) => s.grid.findIndex((v) => v < 0);
const wrongValue = (s: SudokuState, i: number) => (s.solution[i] + 1) % 4;

describe('partita nuova', () => {
  test('caselle vuote: 6, 8 e 10, come l\'originale', () => {
    expect(SUDOKU_BLANKS).toEqual({ easy: 6, medium: 8, hard: 10 });
    expect([SUDOKU_ERROR_MS, SUDOKU_WIN_DELAY_MS]).toEqual([450, 400]);
  });

  test.each(DIFFICULTIES)('%s: soluzione valida, soluzione unica e caselle vuote giuste, per cento semi', (difficulty) => {
    for (let seed = 0; seed < 100; seed++) {
      const state = createSudoku(difficulty, POOL, seed);
      expect(isValidSolution(state.solution)).toBe(true);
      expect(state.grid.filter((v) => v < 0)).toHaveLength(SUDOKU_BLANKS[difficulty]);
      expect(state.grid.every((v, i) => v < 0 || v === state.solution[i])).toBe(true);
      expect(state.fixed).toEqual(state.grid.map((v) => v >= 0));
      expect(countSolutions([...state.grid], 2)).toBe(1);
    }
  });

  test('quattro animali diversi del pool, stato iniziale pulito', () => {
    const state = createSudoku('medium', POOL, 5);
    expect(state.symbols).toHaveLength(4);
    expect(new Set(state.symbols).size).toBe(4);
    expect(state.symbols.every((design) => POOL.includes(design))).toBe(true);
    expect(state).toMatchObject({ selected: -1, errors: 0, moves: 0, hintsUsed: 0, difficulty: 'medium', seed: 5 });
  });

  test('stesso seme, stessa partita; semi diversi, partite diverse', () => {
    expect(createSudoku('hard', POOL, 9)).toEqual(createSudoku('hard', POOL, 9));
    expect(createSudoku('hard', POOL, 9).solution).not.toEqual(createSudoku('hard', POOL, 10).solution);
  });

  test('countSolutions conta le soluzioni e si ferma al limite', () => {
    expect(countSolutions(Array(16).fill(-1), 3)).toBe(3);
    const full = createSudoku('easy', POOL, 1).solution;
    expect(countSolutions([...full], 2)).toBe(1);
  });
});

describe('scegliere una casella', () => {
  test('una casella vuota si sceglie; una data dall\'inizio o che non esiste no', () => {
    const state = createSudoku('easy', POOL, 3);
    const blank = firstBlank(state);
    expect(selectCell(state, blank).selected).toBe(blank);
    const given = state.fixed.findIndex(Boolean);
    expect(selectCell(state, given)).toBe(state);
    expect(selectCell(state, 16)).toBe(state);
    expect(selectCell(state, -1)).toBe(state);
  });
});

describe('mettere un animale', () => {
  test('il valore giusto entra, la casella resta scelta e conta una mossa', () => {
    const start = createSudoku('easy', POOL, 3);
    const i = firstBlank(start);
    const done = placeValue(selectCell(start, i), start.solution[i]);
    expect(done.grid[i]).toBe(start.solution[i]);
    expect(done).toMatchObject({ selected: i, moves: 1, errors: 0 });
  });

  test('uno sbagliato non entra e conta un errore e una mossa', () => {
    const start = createSudoku('easy', POOL, 3);
    const i = firstBlank(start);
    const done = placeValue(selectCell(start, i), wrongValue(start, i));
    expect(done.grid[i]).toBe(-1);
    expect(done).toMatchObject({ errors: 1, moves: 1 });
  });

  test('svuotare con -1 conta una mossa, anche su una casella già vuota', () => {
    const start = createSudoku('easy', POOL, 3);
    const i = firstBlank(start);
    const filled = placeValue(selectCell(start, i), start.solution[i]);
    const erased = placeValue(filled, -1);
    expect(erased.grid[i]).toBe(-1);
    expect(erased.moves).toBe(2);
    expect(placeValue(erased, -1).moves).toBe(3);
  });

  test('senza casella scelta o con una data dall\'inizio non succede niente', () => {
    const start = createSudoku('easy', POOL, 3);
    expect(placeValue(start, 1)).toBe(start);
    const given = start.fixed.findIndex(Boolean);
    expect(placeValue({ ...start, selected: given }, (start.solution[given] + 1) % 4)).toEqual({ ...start, selected: given });
  });

  test('con tutte le caselle giuste si vince e le stelle seguono gli errori', () => {
    let state = createSudoku('hard', POOL, 4);
    expect(isSudokuWon(state)).toBe(false);
    for (let i = 0; i < 16; i++) {
      if (state.fixed[i]) continue;
      state = placeValue(selectCell(state, i), state.solution[i]);
    }
    expect(isSudokuWon(state)).toBe(true);
    expect(state.errors).toBe(0);
    expect(sudokuStars(state.errors)).toBe(3);
  });
});

describe('stelle', () => {
  test.each([[0, 3], [1, 2], [2, 2], [3, 1], [10, 1]] as const)('%i errori: %i stelle', (errors, stars) => {
    expect(sudokuStars(errors)).toBe(stars);
  });
});

describe('aiuto', () => {
  test('riempie una casella giusta, toglie la scelta e conta l\'aiuto, senza contare una mossa', () => {
    const base = createSudoku('medium', POOL, 6);
    const start = selectCell(base, firstBlank(base));
    const hinted = hintSudoku(start)!;
    expect(hinted).toMatchObject({ selected: -1, hintsUsed: 1, moves: 0, errors: 0 });
    const changed = hinted.grid.flatMap((v, i) => (v !== start.grid[i] ? [i] : []));
    expect(changed).toHaveLength(1);
    expect(hinted.grid[changed[0]]).toBe(start.solution[changed[0]]);
    expect(start.grid[changed[0]]).toBe(-1);
  });

  test('la casella dell\'aiuto è a caso: con semi diversi non è sempre la stessa posizione tra le vuote', () => {
    const picked = new Set<number>();
    for (let seed = 0; seed < 20; seed++) {
      const state = createSudoku('hard', POOL, seed);
      const hinted = hintSudoku(state)!;
      const blanks = state.grid.flatMap((v, i) => (v < 0 ? [i] : []));
      picked.add(blanks.indexOf(hinted.grid.findIndex((v, i) => v !== state.grid[i])));
    }
    expect(picked.size).toBeGreaterThan(3);
  });

  test('è ripetibile: stesso stato, stessa casella; si può usare fino a 3 volte', () => {
    const start = createSudoku('hard', POOL, 7);
    expect(hintSudoku(start)).toEqual(hintSudoku(start));
    let state = start;
    for (let n = 1; n <= 3; n++) {
      state = hintSudoku(state)!;
      expect(state.hintsUsed).toBe(n);
    }
    expect(hintSudoku(state)).toBeNull();
  });

  test('senza caselle da riempire non fa niente', () => {
    let state = createSudoku('easy', POOL, 8);
    for (let i = 0; i < 16; i++) if (!state.fixed[i]) state = placeValue(selectCell(state, i), state.solution[i]);
    expect(isSudokuWon(state)).toBe(true);
    expect(hintSudoku(state)).toBeNull();
  });

  test('con l\'aiuto si può finire la partita', () => {
    let state = createSudoku('easy', POOL, 2);
    for (let n = 0; n < 3; n++) state = hintSudoku(state)!;
    for (let i = 0; i < 16; i++) if (!state.fixed[i] && state.grid[i] !== state.solution[i]) state = placeValue(selectCell(state, i), state.solution[i]);
    expect(isSudokuWon(state)).toBe(true);
  });
});

describe('rimborso', () => {
  test('si rimborsa se non si è messo né tolto niente, anche dopo aver scelto una casella o usato un aiuto', () => {
    const start = createSudoku('easy', POOL, 3);
    expect(canRefundSudoku(start)).toBe(true);
    expect(canRefundSudoku(selectCell(start, firstBlank(start)))).toBe(true);
    expect(canRefundSudoku(hintSudoku(start)!)).toBe(true);
  });

  test('non si rimborsa dopo una mossa, giusta, sbagliata o di cancellazione, né a partita vinta', () => {
    const start = createSudoku('easy', POOL, 3);
    const i = firstBlank(start);
    expect(canRefundSudoku(placeValue(selectCell(start, i), wrongValue(start, i)))).toBe(false);
    expect(canRefundSudoku(placeValue(selectCell(start, i), start.solution[i]))).toBe(false);
    expect(canRefundSudoku(placeValue(selectCell(start, i), -1))).toBe(false);
    let won = start;
    for (let k = 0; k < 16; k++) if (!won.fixed[k]) won = placeValue(selectCell(won, k), won.solution[k]);
    expect(canRefundSudoku({ ...won, moves: 0 })).toBe(false);
  });
});
