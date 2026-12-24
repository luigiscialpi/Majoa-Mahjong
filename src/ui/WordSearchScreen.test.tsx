import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { createMemorySaveStore } from '../application/saveStore';
import { newProgress, type Progress } from '../domain/progress';
import { PUZZLE_FIRST_WIN_COINS } from '../domain/puzzles';
import { WORD_SEARCH_HINT_MS, WORD_SEARCH_WIN_DELAY_MS, createWordSearch } from '../domain/wordSearchPuzzle';
import { createFakeSoundService } from '../infrastructure/audio/fakeSoundService';
import { setSoundService } from '../infrastructure/audio/soundService';
import { LanguageProvider, type Language } from '../infrastructure/i18n';
import { WordSearchScreen } from './WordSearchScreen';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

let sound = createFakeSoundService();
beforeEach(() => {
  jest.useFakeTimers();
  sound = createFakeSoundService();
  setSoundService(sound.service);
});
afterEach(() => {
  setSoundService(null);
  jest.useRealTimers();
});

async function setup(options: { difficulty?: 'easy' | 'medium' | 'hard'; lang?: Language; seed?: number; coins?: number } = {}) {
  const { difficulty = 'easy', lang = 'it', seed = 7, coins = 5 } = options;
  const startProgress: Progress = { ...newProgress(), coins };
  const store = createMemorySaveStore();
  let latest = startProgress;
  const onProgress = jest.fn((next: Progress) => {
    latest = next;
  });
  const onExit = jest.fn();
  await render(
    <LanguageProvider initial={lang}>
      <WordSearchScreen difficulty={difficulty} store={store} progress={startProgress} onProgress={onProgress} onExit={onExit} seed={seed} />
    </LanguageProvider>,
  );
  return { onProgress, onExit, getProgress: () => latest, expected: createWordSearch(difficulty, lang, seed) };
}

describe('WordSearchScreen', () => {
  test('mostra il titolo, le parole nella lingua attiva e la griglia', async () => {
    const { expected } = await setup({ lang: 'en', seed: 11 });
    expect(screen.getByText('Word search')).toBeTruthy();
    expect(screen.getByTestId('wordSearch-info').props.children).toBe(`Words: 0/${expected.words.length}`);
    for (const w of expected.words) {
      expect(screen.getByTestId(`wordSearch-word-${w.w}`).props.children).toBe(w.w);
    }
    expect(screen.getByTestId('wordSearch-cell-0')).toBeTruthy();
  });

  test('tocco sulla prima e ultima lettera trova la parola, errore su tocco sbagliato', async () => {
    const { expected } = await setup({ seed: 7 });
    const target = expected.words[0];

    await fireEvent.press(screen.getByTestId(`wordSearch-cell-${target.a}`));
    expect(sound.played).toContain('select');

    const wrong = (target.a + 1) % expected.cells.length;
    await fireEvent.press(screen.getByTestId(`wordSearch-cell-${wrong === target.b ? (wrong + 1) % expected.cells.length : wrong}`));
    expect(sound.played).toContain('blocked');

    await fireEvent.press(screen.getByTestId(`wordSearch-cell-${target.b}`));
    await fireEvent.press(screen.getByTestId(`wordSearch-cell-${target.a}`));
    expect(sound.matches).toContain(1);
    expect(screen.getByTestId('wordSearch-info').props.children).toBe(`Parole: 1/${expected.words.length}`);
  });

  test('aiuto evidenzia la prima lettera con anello giallo per 3200 ms', async () => {
    const { expected } = await setup({ seed: 7 });
    const target = expected.words[0];
    await fireEvent.press(screen.getByTestId('wordSearch-hint'));
    expect(screen.getByTestId(`wordSearch-hint-${target.a}`)).toBeTruthy();
    expect(screen.getByTestId('wordSearch-note').props.children).toContain(target.w);
    await act(async () => {
      jest.advanceTimersByTime(WORD_SEARCH_HINT_MS);
    });
    expect(screen.queryByTestId(`wordSearch-hint-${target.a}`)).toBeNull();
  });

  test('uscire senza mosse rimborsa la moneta', async () => {
    const { onExit, getProgress } = await setup({ coins: 5 });
    expect(screen.getByTestId('wordSearch-coins').props.children).toBe('✨ 4');
    await fireEvent.press(screen.getByTestId('wordSearch-back'));
    expect(onExit).toHaveBeenCalled();
    expect(getProgress().coins).toBe(5);
  });

  test('completare tutte le parole apre la vittoria e assegna le monete', async () => {
    const { expected, getProgress } = await setup({ coins: 5, seed: 3 });
    expect(screen.getByTestId('wordSearch-coins').props.children).toBe('✨ 4');
    for (const w of expected.words) {
      await fireEvent.press(screen.getByTestId(`wordSearch-cell-${w.a}`));
      await fireEvent.press(screen.getByTestId(`wordSearch-cell-${w.b}`));
    }
    await act(async () => {
      jest.advanceTimersByTime(WORD_SEARCH_WIN_DELAY_MS);
    });
    expect(getProgress().puzzles['wordSearch:easy']).toBe(3);
    expect(getProgress().coins).toBe(5 - 1 + PUZZLE_FIRST_WIN_COINS);
  });

  test('senza monete mostra l’avviso e nessuna griglia', async () => {
    await setup({ coins: 0 });
    expect(screen.getByTestId('wordSearch-notice')).toBeTruthy();
    expect(screen.queryByTestId('wordSearch-board')).toBeNull();
  });
});
