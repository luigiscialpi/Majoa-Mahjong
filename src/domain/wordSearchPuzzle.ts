import { createRng } from './prng';
import { PUZZLE_HINTS, starsBy, type PuzzleDifficulty } from './puzzles';
import type { Stars } from './stars';

/** Lingue supportate dalle liste di parole dell'originale (`WORDS`). */
export type WordSearchLang = 'it' | 'en' | 'fr';

/** Le liste di 14 animali dell'originale (`WORDS`, riga 3092). */
export const WORD_SEARCH_LISTS: Readonly<Record<WordSearchLang, readonly string[]>> = {
  fr: ['CHAT', 'CHIEN', 'LAPIN', 'RENARD', 'PANDA', 'TIGRE', 'SINGE', 'KOALA', 'LION', 'OURS', 'HIBOU', 'VACHE', 'CANARD', 'POULE'],
  en: ['CAT', 'DOG', 'RABBIT', 'FOX', 'PANDA', 'TIGER', 'MONKEY', 'KOALA', 'LION', 'BEAR', 'OWL', 'COW', 'DUCK', 'HEN'],
  it: ['GATTO', 'CANE', 'VOLPE', 'ORSO', 'LEONE', 'TIGRE', 'PANDA', 'KOALA', 'RANA', 'POLPO', 'GUFO', 'MUCCA', 'ANATRA', 'PESCE'],
};

/** Parametri per difficoltà (`buildWords`, riga 3096): griglia, numero parole, parole inverse e diagonali. */
export const WORD_SEARCH_CONFIG = {
  easy: { size: 6, words: 4, allowReverse: false, allowDiagonal: false },
  medium: { size: 7, words: 5, allowReverse: true, allowDiagonal: false },
  hard: { size: 8, words: 6, allowReverse: true, allowDiagonal: true },
} as const satisfies Record<PuzzleDifficulty, { size: number; words: number; allowReverse: boolean; allowDiagonal: boolean }>;

/** Probabilità di parola al contrario dal Medio in su (`Math.random() < .35 && r > 1`). */
export const WORD_SEARCH_REVERSE_CHANCE = 0.35;
/** Tentativi massimi per far entrare tutte le parole e posizioni per ciascuna parola. */
export const WORD_SEARCH_MAX_ATTEMPTS = 40;
export const WORD_SEARCH_MAX_TRIES = 300;
/** Alfabeto per riempire le caselle vuote. */
export const WORD_SEARCH_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
/** Soglie errori -> stelle: ≤ 1 → 3★, ≤ 4 → 2★, oltre → 1★ (`starsBy(puz.errors, 1, 4)`). */
export const WORD_SEARCH_STARS = { three: 1, two: 4 } as const;
/** Ritardo prima della scheda vittoria e durata dell'anello dell'aiuto (ms). */
export const WORD_SEARCH_WIN_DELAY_MS = 450;
export const WORD_SEARCH_HINT_MS = 3200;

/** Una parola nascosta nella griglia, con gli indici della prima (`a`) e dell'ultima (`b`) lettera. */
export type PlacedWord = {
  readonly w: string;
  readonly a: number;
  readonly b: number;
};

/** Stato puro di una partita di Cerca parole. */
export type WordSearchState = {
  readonly difficulty: PuzzleDifficulty;
  readonly lang: WordSearchLang;
  readonly size: number;
  readonly cells: readonly string[];
  readonly words: readonly PlacedWord[];
  readonly found: readonly string[];
  readonly firstCell: number;
  readonly moves: number;
  readonly errors: number;
  readonly hintsUsed: number;
};

export type WordSearchTapOutcome = 'select' | 'found' | 'miss' | 'same' | 'ignored';

function shuffle<T>(items: T[], rand: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

/** Genera una griglia ripetibile dal seme (`buildWords` dell'originale). */
export function createWordSearch(difficulty: PuzzleDifficulty, lang: WordSearchLang, seed: number): WordSearchState {
  const cfg = WORD_SEARCH_CONFIG[difficulty];
  const n = cfg.size;
  const k = cfg.words;
  const dirs: readonly (readonly [number, number])[] = cfg.allowDiagonal
    ? [[0, 1], [1, 0], [1, 1], [-1, 1]]
    : [[0, 1], [1, 0]];
  const pool = WORD_SEARCH_LISTS[lang].filter((w) => w.length <= n);
  const rand = createRng(seed);

  let cells: string[] = [];
  let placed: PlacedWord[] = [];

  const nextFloat = () => rand.next();

  for (let att = 0; att < WORD_SEARCH_MAX_ATTEMPTS; att++) {
    const chosen = shuffle(pool.slice(), nextFloat).slice(0, k);
    cells = Array<string>(n * n).fill('');
    placed = [];

    for (const w of chosen) {
      for (let t = 0; t < WORD_SEARCH_MAX_TRIES; t++) {
        const d = dirs[Math.floor(rand.next() * dirs.length)];
        const rev = rand.next() < WORD_SEARCH_REVERSE_CHANCE && cfg.allowReverse;
        const ww = rev ? w.split('').reverse().join('') : w;
        const sx = Math.floor(rand.next() * n);
        const sy = Math.floor(rand.next() * n);
        const ex = sx + d[1] * (ww.length - 1);
        const ey = sy + d[0] * (ww.length - 1);
        if (ex < 0 || ex >= n || ey < 0 || ey >= n) continue;

        let ok = true;
        const pos: number[] = [];
        for (let j = 0; j < ww.length; j++) {
          const cx = sx + d[1] * j;
          const cy = sy + d[0] * j;
          const idx = cy * n + cx;
          if (cells[idx] && cells[idx] !== ww[j]) {
            ok = false;
            break;
          }
          pos.push(idx);
        }
        if (!ok) continue;

        for (let j = 0; j < ww.length; j++) cells[pos[j]] = ww[j];
        placed.push({ w, a: pos[0], b: pos[pos.length - 1] });
        break;
      }
    }

    if (placed.length === k) break;
  }

  for (let i = 0; i < n * n; i++) {
    if (!cells[i]) cells[i] = WORD_SEARCH_ALPHABET[Math.floor(rand.next() * WORD_SEARCH_ALPHABET.length)];
  }

  return {
    difficulty,
    lang,
    size: n,
    cells,
    words: placed,
    found: [],
    firstCell: -1,
    moves: 0,
    errors: 0,
    hintsUsed: 0,
  };
}

/** Vero se `cell` appartiene al segmento della parola `word` (`inLine` dell'originale). */
export function isCellInWord(word: PlacedWord, cell: number, size: number): boolean {
  const ax = word.a % size;
  const ay = Math.floor(word.a / size);
  const bx = word.b % size;
  const by = Math.floor(word.b / size);
  const cx = cell % size;
  const cy = Math.floor(cell / size);
  const dx = Math.sign(bx - ax);
  const dy = Math.sign(by - ay);
  const len = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
  for (let j = 0; j <= len; j++) {
    if (ax + dx * j === cx && ay + dy * j === cy) return true;
  }
  return false;
}

/** Vero se la casella fa parte di una parola già trovata. */
export function isCellFound(state: WordSearchState, cell: number): boolean {
  if (state.found.length === 0) return false;
  return state.words.some((w) => state.found.includes(w.w) && isCellInWord(w, cell, state.size));
}

export function foundCount(state: WordSearchState): number {
  return state.found.length;
}

export function isWordSearchWon(state: WordSearchState): boolean {
  return state.words.length > 0 && state.found.length === state.words.length;
}

export function wordSearchStars(state: WordSearchState): Stars {
  return starsBy(state.errors, WORD_SEARCH_STARS.three, WORD_SEARCH_STARS.two);
}

/** Si rimborsa la ✨ solo uscendo senza aver chiuso nessuna selezione (`moves === 0`). */
export function canRefundWordSearch(state: WordSearchState): boolean {
  return state.moves === 0;
}

/** Gestisce il tocco di una casella (prima lettera → selezione, seconda lettera → verifica). */
export function tapWordSearchCell(state: WordSearchState, cell: number): { state: WordSearchState; outcome: WordSearchTapOutcome } {
  if (isWordSearchWon(state) || cell < 0 || cell >= state.cells.length) {
    return { state, outcome: 'ignored' };
  }
  if (state.firstCell < 0) {
    return { state: { ...state, firstCell: cell }, outcome: 'select' };
  }
  const a = state.firstCell;
  const moves = state.moves + 1;
  const hit = state.words.find((w) => (w.a === a && w.b === cell) || (w.a === cell && w.b === a));
  if (hit && !state.found.includes(hit.w)) {
    return {
      state: { ...state, firstCell: -1, moves, found: [...state.found, hit.w] },
      outcome: 'found',
    };
  }
  if (a !== cell) {
    return {
      state: { ...state, firstCell: -1, moves, errors: state.errors + 1 },
      outcome: 'miss',
    };
  }
  return {
    state: { ...state, firstCell: -1, moves },
    outcome: 'same',
  };
}

/** Aiuto: indica la prima lettera della prima parola ancora da trovare. */
export function hintWordSearch(state: WordSearchState): { state: WordSearchState; word: PlacedWord } | null {
  if (state.hintsUsed >= PUZZLE_HINTS || isWordSearchWon(state)) return null;
  const word = state.words.find((w) => !state.found.includes(w.w));
  if (!word) return null;
  return {
    state: { ...state, hintsUsed: state.hintsUsed + 1 },
    word,
  };
}
