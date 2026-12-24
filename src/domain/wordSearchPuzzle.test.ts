import {
  WORD_SEARCH_ALPHABET,
  WORD_SEARCH_CONFIG,
  WORD_SEARCH_HINT_MS,
  WORD_SEARCH_LISTS,
  WORD_SEARCH_MAX_ATTEMPTS,
  WORD_SEARCH_MAX_TRIES,
  WORD_SEARCH_REVERSE_CHANCE,
  WORD_SEARCH_STARS,
  WORD_SEARCH_WIN_DELAY_MS,
  canRefundWordSearch,
  createWordSearch,
  foundCount,
  hintWordSearch,
  isCellFound,
  isCellInWord,
  isWordSearchWon,
  tapWordSearchCell,
  wordSearchStars,
  type WordSearchLang,
} from './wordSearchPuzzle';
import { PUZZLE_DIFFICULTIES, PUZZLE_HINTS } from './puzzles';

const fs: { readFileSync(path: string, encoding: string): string } = jest.requireActual('fs');
const html = fs.readFileSync('reference/majoa-originale/Majoa Mahjong.html', 'utf8');

function extractWordsList(lang: WordSearchLang): string[] {
  const re = new RegExp(`${lang}:\\[([^\\]]+)\\]`);
  const match = html.slice(html.indexOf('var WORDS={')).match(re);
  if (!match) throw new Error(`WORDS.${lang} non trovato`);
  return match[1].split(',').map((s) => s.trim().replace(/^'|'$/g, ''));
}

describe('parametri letti dall’originale', () => {
  test('liste WORDS identiche all’originale per fr, en, it', () => {
    for (const lang of ['fr', 'en', 'it'] as const) {
      expect(WORD_SEARCH_LISTS[lang]).toEqual(extractWordsList(lang));
    }
  });

  test('parametri buildWords, alfabeto, soglie stelle e tempi coincidono', () => {
    expect(html).toContain('var n=[6,7,8][r-1], k=[4,5,6][r-1]');
    expect(WORD_SEARCH_CONFIG.easy).toEqual({ size: 6, words: 4, allowReverse: false, allowDiagonal: false });
    expect(WORD_SEARCH_CONFIG.medium).toEqual({ size: 7, words: 5, allowReverse: true, allowDiagonal: false });
    expect(WORD_SEARCH_CONFIG.hard).toEqual({ size: 8, words: 6, allowReverse: true, allowDiagonal: true });

    expect(html).toContain('Math.random()<.35&&r>1');
    expect(WORD_SEARCH_REVERSE_CHANCE).toBe(0.35);
    expect(html).toContain('for(att=0;att<40;att++)');
    expect(WORD_SEARCH_MAX_ATTEMPTS).toBe(40);
    expect(html).toContain('for(var t=0;t<300;t++)');
    expect(WORD_SEARCH_MAX_TRIES).toBe(300);
    expect(html).toContain(`var ALPHA='${WORD_SEARCH_ALPHABET}'`);
    expect(html).toContain('starsBy(puz.errors,1,4)');
    expect(WORD_SEARCH_STARS).toEqual({ three: 1, two: 4 });
    expect(html).toContain('puzWin(st,450)');
    expect(WORD_SEARCH_WIN_DELAY_MS).toBe(450);
    expect(html).toContain("flash(cs[w.a],'hintA',3200)");
    expect(WORD_SEARCH_HINT_MS).toBe(3200);
  });
});

describe('generazione ripetibile e regole', () => {
  test('stesso seme produce la stessa griglia', () => {
    const a = createWordSearch('medium', 'it', 42);
    const b = createWordSearch('medium', 'it', 42);
    expect(a).toEqual(b);
  });

  test('tutte le parole piazzate stanno nella griglia e corrispondono alle lettere (dritte o inverse)', () => {
    for (const lang of ['it', 'en', 'fr'] as const) {
      for (const difficulty of PUZZLE_DIFFICULTIES) {
        const cfg = WORD_SEARCH_CONFIG[difficulty];
        for (let seed = 1; seed <= 10; seed++) {
          const state = createWordSearch(difficulty, lang, seed);
          expect(state.size).toBe(cfg.size);
          expect(state.cells).toHaveLength(cfg.size * cfg.size);
          expect(state.words).toHaveLength(cfg.words);
          for (const word of state.words) {
            expect(word.w.length).toBeLessThanOrEqual(cfg.size);
            const ax = word.a % cfg.size;
            const ay = Math.floor(word.a / cfg.size);
            const bx = word.b % cfg.size;
            const by = Math.floor(word.b / cfg.size);
            const dx = Math.sign(bx - ax);
            const dy = Math.sign(by - ay);
            const len = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
            expect(len + 1).toBe(word.w.length);
            let read = '';
            for (let j = 0; j <= len; j++) {
              const idx = (ay + dy * j) * cfg.size + (ax + dx * j);
              expect(isCellInWord(word, idx, cfg.size)).toBe(true);
              read += state.cells[idx];
            }
            const rev = word.w.split('').reverse().join('');
            expect([word.w, rev]).toContain(read);
            if (!cfg.allowDiagonal) expect(dx === 0 || dy === 0).toBe(true);
            if (!cfg.allowReverse) expect(read).toBe(word.w);
          }
        }
      }
    }
  });

  test('selezione prima/ultima lettera funziona in entrambe le direzioni, errore solo se celle diverse', () => {
    const start = createWordSearch('easy', 'it', 7);
    const target = start.words[0];
    expect(canRefundWordSearch(start)).toBe(true);

    // Tocco stessa cella: conta una mossa ma nessun errore
    const s1 = tapWordSearchCell(start, target.a);
    expect(s1.outcome).toBe('select');
    expect(s1.state.firstCell).toBe(target.a);
    const same = tapWordSearchCell(s1.state, target.a);
    expect(same.outcome).toBe('same');
    expect(same.state.moves).toBe(1);
    expect(same.state.errors).toBe(0);
    expect(canRefundWordSearch(same.state)).toBe(false);

    // Tocco sbagliato (celle diverse)
    const wrong = (target.a + 1) % start.cells.length;
    const w1 = tapWordSearchCell(same.state, target.a);
    const w2 = tapWordSearchCell(w1.state, wrong === target.b ? (wrong + 1) % start.cells.length : wrong);
    expect(w2.outcome).toBe('miss');
    expect(w2.state.errors).toBe(1);

    // Tocco giusto al contrario (prima `b`, poi `a`)
    const f1 = tapWordSearchCell(w2.state, target.b);
    const f2 = tapWordSearchCell(f1.state, target.a);
    expect(f2.outcome).toBe('found');
    expect(foundCount(f2.state)).toBe(1);
    expect(isCellFound(f2.state, target.a)).toBe(true);
    expect(isCellFound(f2.state, target.b)).toBe(true);
  });

  test('vittoria e stelle (≤1 → 3★, ≤4 → 2★, >4 → 1★)', () => {
    let state = createWordSearch('easy', 'it', 3);
    for (const w of state.words) {
      state = tapWordSearchCell(state, w.a).state;
      state = tapWordSearchCell(state, w.b).state;
    }
    expect(isWordSearchWon(state)).toBe(true);
    expect(wordSearchStars(state)).toBe(3);

    expect(wordSearchStars({ ...state, errors: 1 })).toBe(3);
    expect(wordSearchStars({ ...state, errors: 2 })).toBe(2);
    expect(wordSearchStars({ ...state, errors: 4 })).toBe(2);
    expect(wordSearchStars({ ...state, errors: 5 })).toBe(1);
  });

  test('aiuto indica la prima parola non trovata e si ferma a PUZZLE_HINTS', () => {
    let state = createWordSearch('easy', 'en', 9);
    for (let i = 0; i < PUZZLE_HINTS; i++) {
      const h = hintWordSearch(state);
      expect(h).not.toBeNull();
      expect(h!.word).toEqual(state.words[0]);
      state = h!.state;
    }
    expect(hintWordSearch(state)).toBeNull();
  });
});
