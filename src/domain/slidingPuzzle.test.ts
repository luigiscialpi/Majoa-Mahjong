import {
  SLIDING_LAYOUTS,
  SLIDING_SHUFFLE_STEPS,
  SLIDING_WIN_DELAY_MS,
  canRefundSliding,
  createSliding,
  hintSliding,
  isNextToBlank,
  isSlidingWon,
  moveSliding,
  slidingBlank,
  slidingStars,
  type SlidingState,
} from './slidingPuzzle';

const POOL = Array.from({ length: 28 }, (_, i) => i);
const DIFFICULTIES = ['easy', 'medium', 'hard'] as const;

/** Una partita con la tavola data, per provare le regole a mano. */
const withBoard = (difficulty: (typeof DIFFICULTIES)[number], board: number[]): SlidingState => ({ ...createSliding(difficulty, POOL, 1), board, solution: [], moves: 0, hintsUsed: 0 });

describe('griglie e mescolamento', () => {
  test('3×3, 4×4 e 5×5, con 70, 150 e 260 mosse di mescolamento, come l\'originale', () => {
    expect(SLIDING_LAYOUTS).toEqual({ easy: { columns: 3, rows: 3 }, medium: { columns: 4, rows: 4 }, hard: { columns: 5, rows: 5 } });
    expect(SLIDING_SHUFFLE_STEPS).toEqual({ easy: 70, medium: 150, hard: 260 });
    expect(SLIDING_WIN_DELAY_MS).toBe(350);
  });

  test.each(DIFFICULTIES)('%s: tavola con tutti i pezzi, non già finita e risolvibile seguendo la soluzione, per cento semi', (difficulty) => {
    const { columns, rows } = SLIDING_LAYOUTS[difficulty];
    const total = columns * rows;
    for (let seed = 0; seed < 100; seed++) {
      const start = createSliding(difficulty, POOL, seed);
      expect([...start.board].sort((a, b) => a - b)).toEqual(Array.from({ length: total }, (_, i) => i));
      expect(isSlidingWon(start)).toBe(false);
      expect(start.solution).toHaveLength(SLIDING_SHUFFLE_STEPS[difficulty]);
      let state = start;
      for (const cell of start.solution) {
        const next = moveSliding(state, cell);
        expect(next).not.toBe(state); // ogni tocco della soluzione è una mossa possibile
        state = next;
      }
      expect(isSlidingWon(state)).toBe(true);
      expect(state.moves).toBe(SLIDING_SHUFFLE_STEPS[difficulty]);
    }
  });

  test('il mescolamento non torna subito indietro', () => {
    for (const difficulty of DIFFICULTIES) {
      for (let seed = 0; seed < 50; seed++) {
        const { solution } = createSliding(difficulty, POOL, seed);
        for (let i = 0; i + 2 < solution.length; i++) expect(solution[i + 2]).not.toBe(solution[i]);
      }
    }
  });

  test('un animale del pool; stesso seme, stessa partita; semi diversi, partite diverse', () => {
    const state = createSliding('medium', POOL, 5);
    expect(POOL).toContain(state.design);
    expect(state).toMatchObject({ difficulty: 'medium', columns: 4, rows: 4, moves: 0, hintsUsed: 0 });
    expect(createSliding('hard', POOL, 9)).toEqual(createSliding('hard', POOL, 9));
    expect(createSliding('hard', POOL, 9).board).not.toEqual(createSliding('hard', POOL, 10).board);
    expect(new Set(Array.from({ length: 30 }, (_, seed) => createSliding('easy', POOL, seed).design)).size).toBeGreaterThan(5);
  });
});

describe('far scorrere i pezzi', () => {
  test('un pezzo accanto al vuoto scorre nel vuoto, il vuoto passa al suo posto e conta una mossa', () => {
    // 3×3 con il vuoto (8) in basso a destra
    const state = withBoard('easy', [0, 1, 2, 3, 4, 5, 6, 7, 8]);
    const moved = moveSliding(state, 7);
    expect(moved.board).toEqual([0, 1, 2, 3, 4, 5, 6, 8, 7]);
    expect(moved.moves).toBe(1);
    const again = moveSliding(moved, 4);
    expect(again.board).toEqual([0, 1, 2, 3, 8, 5, 6, 4, 7]);
    expect(again.moves).toBe(2);
    expect(state.board).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });

  test('un pezzo lontano dal vuoto, il vuoto stesso o una casella che non esiste non fanno niente', () => {
    const state = withBoard('easy', [0, 1, 2, 3, 4, 5, 6, 7, 8]);
    for (const cell of [0, 1, 2, 3, 4, 6, 8, -1, 9]) expect(moveSliding(state, cell)).toBe(state);
  });

  test('una casella fuori dalla tavola non scorre nemmeno quando sarebbe «accanto» al vuoto', () => {
    // il vuoto in basso a destra: la casella 11 starebbe sotto di lui; il vuoto in alto a sinistra: la -3 starebbe sopra
    const bottom = withBoard('easy', [0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(isNextToBlank(bottom, 11)).toBe(false);
    expect(moveSliding(bottom, 11)).toBe(bottom);
    const top = withBoard('easy', [8, 1, 2, 3, 4, 5, 6, 7, 0]);
    expect(isNextToBlank(top, -3)).toBe(false);
    expect(moveSliding(top, -3)).toBe(top);
    expect(moveSliding(top, 1).board).toEqual([1, 8, 2, 3, 4, 5, 6, 7, 0]);
  });

  test('a capo non è accanto: il vuoto a inizio riga non tocca la fine della riga sopra', () => {
    // 4×4 con il vuoto (15) nella casella 4 (colonna 0, riga 1) e il pezzo 4 in fondo
    const board = [0, 1, 2, 3, 15, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 4];
    const state = withBoard('medium', board);
    expect(slidingBlank(state)).toBe(15);
    expect(isNextToBlank(state, 3)).toBe(false);
    expect(isNextToBlank(state, 5)).toBe(true);
    expect(isNextToBlank(state, 0)).toBe(true);
    expect(isNextToBlank(state, 8)).toBe(true);
    expect(isNextToBlank(state, 7)).toBe(false);
    expect(moveSliding(state, 3)).toBe(state);
  });

  test('si vince quando ogni pezzo è al suo posto', () => {
    expect(isSlidingWon(withBoard('easy', [0, 1, 2, 3, 4, 5, 6, 7, 8]))).toBe(true);
    expect(isSlidingWon(withBoard('easy', [0, 1, 2, 3, 4, 5, 6, 8, 7]))).toBe(false);
  });
});

describe('stelle', () => {
  // fino al 60% dei passi del mescolamento 3 stelle, fino al 120% 2, oltre 1
  test.each([
    [70, 42, 3], [70, 43, 2], [70, 84, 2], [70, 85, 1],
    [150, 90, 3], [150, 91, 2], [150, 180, 2], [150, 181, 1],
    [260, 156, 3], [260, 157, 2], [260, 312, 2], [260, 313, 1],
  ])('%i passi, %i mosse: %i stelle', (steps, moves, stars) => {
    expect(slidingStars(moves, steps)).toBe(stars);
  });

  test('rifare esattamente la strada del mescolamento dà 2 stelle: le mosse sono quanto i passi', () => {
    expect(slidingStars(SLIDING_SHUFFLE_STEPS.easy, SLIDING_SHUFFLE_STEPS.easy)).toBe(2);
  });
});

describe('aiuto', () => {
  test('indica il primo pezzo non al suo posto e dove si trova, senza cambiare la tavola', () => {
    const state = withBoard('easy', [1, 0, 2, 3, 4, 5, 6, 7, 8]);
    const hint = hintSliding(state)!;
    expect(hint).toMatchObject({ piece: 0, from: 1, to: 0 });
    expect(hint.state.hintsUsed).toBe(1);
    expect(hint.state.board).toEqual(state.board);
    expect(hint.state.moves).toBe(0);
  });

  test('passa al pezzo successivo quando i primi sono a posto', () => {
    const hint = hintSliding(withBoard('easy', [0, 1, 3, 2, 4, 5, 6, 7, 8]))!;
    expect(hint).toMatchObject({ piece: 2, from: 3, to: 2 });
  });

  test('non considera il vuoto come pezzo da sistemare', () => {
    // tutto a posto tranne due pezzi scambiati in fondo: il primo sbagliato è il 6, non il vuoto
    expect(hintSliding(withBoard('easy', [0, 1, 2, 3, 4, 5, 7, 6, 8]))).toMatchObject({ piece: 6, from: 7, to: 6 });
  });

  test('senza niente da sistemare, o dopo tre aiuti, non c\'è', () => {
    expect(hintSliding(withBoard('easy', [0, 1, 2, 3, 4, 5, 6, 7, 8]))).toBeNull();
    let state = withBoard('easy', [1, 0, 2, 3, 4, 5, 6, 7, 8]);
    for (let n = 1; n <= 3; n++) {
      state = hintSliding(state)!.state;
      expect(state.hintsUsed).toBe(n);
    }
    expect(hintSliding(state)).toBeNull();
  });
});

describe('rimborso', () => {
  test('si rimborsa se non si è mossa nessuna tessera, anche dopo un aiuto o un tocco inutile', () => {
    const start = createSliding('easy', POOL, 3);
    expect(canRefundSliding(start)).toBe(true);
    expect(canRefundSliding(hintSliding(start)!.state)).toBe(true);
    const far = start.board.findIndex((_, cell) => cell !== start.board.indexOf(slidingBlank(start)) && !isNextToBlank(start, cell));
    expect(canRefundSliding(moveSliding(start, far))).toBe(true);
  });

  test('non si rimborsa dopo una mossa né a partita finita', () => {
    const start = createSliding('easy', POOL, 3);
    const near = start.board.findIndex((_, cell) => isNextToBlank(start, cell));
    expect(canRefundSliding(moveSliding(start, near))).toBe(false);
    expect(canRefundSliding({ ...withBoard('easy', [0, 1, 2, 3, 4, 5, 6, 7, 8]) })).toBe(false);
  });
});
