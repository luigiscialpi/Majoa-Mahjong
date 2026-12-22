import {
  DIFFERENCES_CONFIG,
  DIFFERENCES_ERROR_MS,
  DIFFERENCES_HINT_MS,
  DIFFERENCES_WIN_DELAY_MS,
  DIFFERENCE_BADGES,
  DIFFERENCE_KINDS,
  HUE_ROTATE_DEGREES,
  HUE_SATURATE,
  SMALL_SCALE,
  canRefundDifferences,
  createDifferences,
  differenceAt,
  differencesStars,
  hintDifference,
  isDifferencesWon,
  tapDifference,
  type DifferencesState,
} from './differencesPuzzle';
import { PUZZLE_HINTS, starsByErrors, type PuzzleDifficulty } from './puzzles';

// I valori di `buildDiff` e dell'aiuto, letti dal sorgente dell'originale
const fs: { readFileSync(file: string, encoding: string): string } = jest.requireActual('fs');
const html = fs.readFileSync('reference/majoa-originale/Majoa Mahjong.html', 'utf8');
const buildDiff = html.slice(html.indexOf('function buildDiff'), html.indexOf('// ---- Smista i barattoli ----'));
const diffAid = html.slice(html.indexOf("if(k==='diff')puz.aidFn"), html.indexOf("if(k==='jars')puz.aidFn"));

const POOL = Array.from({ length: 28 }, (_, i) => i);
const DIFFICULTIES: readonly PuzzleDifficulty[] = ['easy', 'medium', 'hard'];
const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);

const newGame = (difficulty: PuzzleDifficulty = 'easy', seed = 1) => createDifferences(difficulty, POOL, seed);
/** Una casella senza differenza. */
const equalCell = (s: DifferencesState) => s.base.findIndex((_, k) => !differenceAt(s, k));
const quoted = (text: string) => [...text.matchAll(/'([^']+)'/g)].map((m) => m[1]);

describe('le costanti, come nell\'originale', () => {
  test('colonne, righe e differenze: 3×2 con 3, 3×3 con 4, 4×3 con 5', () => {
    const configs = [...buildDiff.slice(0, 200).matchAll(/\{c:(\d+),r:(\d+),d:(\d+)\}/g)].map((m) => ({ columns: Number(m[1]), rows: Number(m[2]), differences: Number(m[3]) }));
    expect(configs).toEqual([DIFFERENCES_CONFIG.easy, DIFFERENCES_CONFIG.medium, DIFFERENCES_CONFIG.hard]);
    expect(configs).toEqual([
      { columns: 3, rows: 2, differences: 3 },
      { columns: 3, rows: 3, differences: 4 },
      { columns: 4, rows: 3, differences: 5 },
    ]);
  });

  test('i cinque tipi di differenza e i cinque oggetti in più', () => {
    const kinds = /shuffleArr\(\[([^\]]+)\]\)\.slice\(0,cfgD\.d\)/.exec(buildDiff)![1];
    expect(quoted(kinds)).toEqual([...DIFFERENCE_KINDS]);
    const badges = /badges=\[([^\]]+)\]/.exec(buildDiff)![1];
    expect(quoted(badges)).toEqual([...DIFFERENCE_BADGES]);
    expect(buildDiff).toContain('badge:badges[j%badges.length]');
  });

  test('colore ruotato di 150° con saturazione 1,5, più piccolo al 60%', () => {
    const [deg, sat] = /hue-rotate\((\d+)deg\) saturate\(([\d.]+)\)/.exec(buildDiff)!.slice(1).map(Number);
    expect([HUE_ROTATE_DEGREES, HUE_SATURATE]).toEqual([deg, sat]);
    expect(SMALL_SCALE).toBe(Number(/scale\((\.?\d+)\)/.exec(buildDiff)![1].replace(/^\./, '0.')));
  });

  test('esito dopo 500 ms, errore rosso per 450 ms, aiuto che lampeggia 3000 ms', () => {
    expect(DIFFERENCES_WIN_DELAY_MS).toBe(Number(/puzWin\(st,(\d+)\)/.exec(buildDiff)![1]));
    expect(DIFFERENCES_ERROR_MS).toBe(Number(/classList\.remove\('bad'\);\},(\d+)\)/.exec(buildDiff)![1]));
    expect(DIFFERENCES_HINT_MS).toBe(Number(/flash\(g\[rest\[0\]\],'hintA',(\d+)\)/.exec(diffAid)![1]));
  });

  test('le stelle sono quelle degli errori (nessuno 3, fino a 2 due) e l\'uscita senza tocchi rende la ✨', () => {
    expect(buildDiff).toContain('starsBy(puz.errors,0,2)');
    expect(html).toContain('function starsBy(err,a,b){return err<=a?3:(err<=b?2:1);}');
    expect(html).toMatch(/puz&&!puz\.won&&puz\.moves===0\)\{prog\.coins=\(prog\.coins\|\|0\)\+PUZ_COST/);
  });

  test('un tocco su una casella già trovata non conta; uno su una sbagliata conta un errore ogni volta', () => {
    expect(buildDiff).toContain("if(b.classList.contains('ok'))return; puz.moves++;");
    expect(buildDiff).toContain('puz.errors++');
  });
});

describe('createDifferences', () => {
  test.each(DIFFICULTIES)('%s: animali diversi in griglia, differenze in caselle diverse, tutte di tipo diverso', (difficulty) => {
    const { columns, rows, differences } = DIFFERENCES_CONFIG[difficulty];
    for (const seed of SEEDS) {
      const s = newGame(difficulty, seed);
      expect(s.base).toHaveLength(columns * rows);
      expect(new Set(s.base).size).toBe(columns * rows);
      expect(s.base.every((d) => POOL.includes(d))).toBe(true);
      expect(s.differences).toHaveLength(differences);
      expect(new Set(s.differences.map((d) => d.cell)).size).toBe(differences);
      expect(s.differences.every((d) => d.cell >= 0 && d.cell < s.base.length)).toBe(true);
      expect(new Set(s.differences.map((d) => d.kind)).size).toBe(differences);
      expect(s.differences.map((d) => d.badge)).toEqual(DIFFERENCE_BADGES.slice(0, differences));
      expect([s.found, s.errors, s.taps, s.hintsUsed]).toEqual([[], 0, 0, 0]);
    }
  });

  test.each(DIFFICULTIES)('%s: l\'animale di ricambio non è mai uno già in griglia e non si ripete', (difficulty) => {
    for (const seed of SEEDS) {
      const s = newGame(difficulty, seed);
      const spare = s.differences.map((d) => d.design);
      expect(new Set(spare).size).toBe(spare.length);
      for (const design of spare) expect(s.base).not.toContain(design);
    }
  });

  test('con 200 semi escono tutti e cinque i tipi e tutte le sei caselle di Facile', () => {
    const kindsSeen = new Set<string>();
    const cellsSeen = new Set<number>();
    for (const seed of SEEDS) for (const d of newGame('easy', seed).differences) (kindsSeen.add(d.kind), cellsSeen.add(d.cell));
    expect([...kindsSeen].sort()).toEqual([...DIFFERENCE_KINDS].sort());
    expect(cellsSeen.size).toBe(6);
  });

  test('stesso seme, stessa partita; semi diversi, partite diverse', () => {
    expect(newGame('hard', 7)).toEqual(newGame('hard', 7));
    const boards = new Set(SEEDS.map((seed) => JSON.stringify(newGame('hard', seed))));
    expect(boards.size).toBe(SEEDS.length);
  });

  test('con meno animali di quanti servono dà un errore chiaro', () => {
    expect(() => createDifferences('hard', POOL.slice(0, 16), 1)).toThrow(RangeError);
    expect(() => createDifferences('hard', POOL.slice(0, 17), 1)).not.toThrow();
  });
});

describe('tapDifference', () => {
  test('una differenza si trova: resta trovata, conta un tocco e nessun errore', () => {
    const s = newGame('medium');
    const { cell } = s.differences[0];
    const next = tapDifference(s, cell);
    expect([next.found, next.errors, next.taps]).toEqual([[cell], 0, 1]);
    expect(isDifferencesWon(next)).toBe(false);
  });

  test('un animale uguale conta un errore e un tocco; toccarlo ancora conta un altro errore', () => {
    let s = newGame('medium');
    const cell = equalCell(s);
    s = tapDifference(s, cell);
    expect([s.errors, s.taps, s.found]).toEqual([1, 1, []]);
    s = tapDifference(s, cell);
    expect([s.errors, s.taps]).toEqual([2, 2]);
  });

  test('una differenza già trovata non fa niente: lo stato è lo stesso oggetto', () => {
    const s = tapDifference(newGame('easy'), newGame('easy').differences[1].cell);
    expect(tapDifference(s, s.found[0])).toBe(s);
  });

  test('una casella fuori dalla griglia non fa niente', () => {
    const s = newGame('easy');
    expect(tapDifference(s, -1)).toBe(s);
    expect(tapDifference(s, 6)).toBe(s);
  });

  test.each(DIFFICULTIES)('%s: si vince trovando tutte le differenze, in qualsiasi ordine, e poi i tocchi non fanno niente', (difficulty) => {
    let s = newGame(difficulty, 5);
    for (const d of [...s.differences].reverse()) s = tapDifference(s, d.cell);
    expect(isDifferencesWon(s)).toBe(true);
    expect([s.errors, s.taps]).toEqual([0, DIFFERENCES_CONFIG[difficulty].differences]);
    expect(tapDifference(s, equalCell(s))).toBe(s);
  });
});

describe('hintDifference', () => {
  test('mostra la prima differenza non ancora trovata, nell\'ordine dell\'originale, e consuma un aiuto', () => {
    let s = newGame('hard', 3);
    const first = hintDifference(s)!;
    expect(first.cell).toBe(s.differences[0].cell);
    expect(first.state.hintsUsed).toBe(1);
    s = tapDifference(first.state, s.differences[0].cell);
    expect(hintDifference(s)!.cell).toBe(s.differences[1].cell);
  });

  test('non conta come tocco: l\'uscita rende ancora la ✨', () => {
    const s = hintDifference(newGame('easy'))!.state;
    expect(s.taps).toBe(0);
    expect(canRefundDifferences(s)).toBe(true);
  });

  test('dopo tre aiuti non ce ne sono più', () => {
    let s = newGame('easy');
    for (let i = 0; i < PUZZLE_HINTS; i++) s = hintDifference(s)!.state;
    expect(hintDifference(s)).toBeNull();
  });

  test('a partita vinta non c\'è niente da mostrare', () => {
    let s = newGame('easy');
    for (const d of s.differences) s = tapDifference(s, d.cell);
    expect(hintDifference(s)).toBeNull();
  });
});

describe('stelle e rimborso', () => {
  test('0 errori 3 stelle, fino a 2 errori 2, poi 1', () => {
    const s = newGame('easy');
    expect([0, 1, 2, 3, 6].map((errors) => differencesStars({ ...s, errors }))).toEqual([3, 2, 2, 1, 1]);
    expect([0, 1, 2, 3].map((e) => differencesStars({ ...s, errors: e }))).toEqual([0, 1, 2, 3].map(starsByErrors));
  });

  test('rimborso: solo senza tocchi e a partita non finita', () => {
    let s = newGame('easy');
    expect(canRefundDifferences(s)).toBe(true);
    s = tapDifference(s, equalCell(s));
    expect(canRefundDifferences(s)).toBe(false);
    let won = newGame('easy');
    for (const d of won.differences) won = tapDifference(won, d.cell);
    expect(canRefundDifferences(won)).toBe(false);
  });
});
