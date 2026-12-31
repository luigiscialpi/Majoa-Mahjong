import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from './AppText';
import type { SaveStore } from '../application/saveStore';
import type { Progress } from '../domain/progress';
import type { PuzzleDifficulty } from '../domain/puzzles';
import {
  WORD_SEARCH_HINT_MS,
  WORD_SEARCH_WIN_DELAY_MS,
  canRefundWordSearch,
  createWordSearch,
  foundCount,
  hintWordSearch,
  isCellFound,
  isWordSearchWon,
  tapWordSearchCell,
  wordSearchStars,
  type WordSearchState,
} from '../domain/wordSearchPuzzle';
import { useTranslation } from '../infrastructure/i18n';
import { Cardboard } from './Cardboard';
import { PuzzleFrame } from './PuzzleFrame';
import { BODY_GAP, DIF_NOTE, HINT_RING } from './puzzleLayout';
import { fontFamilies } from './theme/typography';
import { usePuzzleSession } from './usePuzzleSession';
import { useTimedMessage } from './useTimedMessage';
import { CELL, GRID, WORD_LIST, wordSearchBoardSize, wordSearchCellOrigin, wordSearchCellSize } from './wordSearchGeometry';

export type WordSearchScreenProps = {
  difficulty: PuzzleDifficulty;
  store: SaveStore;
  progress: Progress;
  /** Aggiorna i progressi in memoria dopo costo, rimborso o vittoria. */
  onProgress: (progress: Progress) => void;
  onExit: () => void;
  /** Seme della partita; assente: casuale. I test lo fissano. */
  seed?: number;
};

/** Cerca parole: le regole di `wordSearchPuzzle.ts` nella cornice comune dei rompicapi (`PuzzleFrame`). */
export function WordSearchScreen({ difficulty, store, progress, onProgress, onExit, seed }: WordSearchScreenProps) {
  const { t, lang } = useTranslation();
  const { width, height } = useWindowDimensions();
  const [game, setGame] = useState<WordSearchState>(() => createWordSearch(difficulty, lang, seed ?? Math.floor(Math.random() * 2 ** 31)));
  const [hintCell, setHintCell] = useState<number | null>(null);
  const session = usePuzzleSession({ id: 'wordSearch', difficulty, store, progress, onProgress, onExit, canRefund: canRefundWordSearch(game) });
  const { phase, finish, audio } = session;
  const { message, show } = useTimedMessage();
  const won = isWordSearchWon(game);
  const playing = phase === 'playing' && !won;

  useEffect(() => {
    if (!won || phase !== 'playing') return;
    const timer = setTimeout(() => finish(wordSearchStars(game), game.hintsUsed > 0), WORD_SEARCH_WIN_DELAY_MS);
    return () => clearTimeout(timer);
  }, [won, phase, finish, game]);

  useEffect(() => {
    if (hintCell === null) return;
    const timer = setTimeout(() => setHintCell(null), WORD_SEARCH_HINT_MS);
    return () => clearTimeout(timer);
  }, [hintCell]);

  const n = game.size;
  const cell = wordSearchCellSize(n, width, height);
  const board = wordSearchBoardSize(n, cell);

  const pressCell = (index: number) => {
    if (!playing) return;
    const res = tapWordSearchCell(game, index);
    if (res.outcome === 'ignored') return;
    setGame(res.state);
    if (res.outcome === 'found') {
      if (hintCell !== null && res.state.found.includes(game.words.find((w) => w.a === hintCell)?.w ?? '')) {
        setHintCell(null);
      }
      audio.match();
    } else if (res.outcome === 'miss') {
      audio.blocked();
    } else if (res.outcome === 'select') {
      audio.select();
    }
  };

  const hint = () => {
    if (!playing) return;
    const res = hintWordSearch(game);
    if (!res) {
      audio.blocked();
      show(t('aidNone'));
      return;
    }
    setGame(res.state);
    setHintCell(res.word.a);
    audio.select();
    show(t('aidWords', { w: res.word.w }), WORD_SEARCH_HINT_MS);
  };

  return (
    <PuzzleFrame
      prefix="wordSearch"
      title={t('pz_words')}
      session={session}
      info={t('pzInfoWords', { a: foundCount(game), b: game.words.length })}
      infoTestID="wordSearch-info"
      hintsUsed={game.hintsUsed}
      onHint={hint}
      note={message}
    >
      <View style={styles.content}>
        <View style={styles.wordList} testID="wordSearch-list">
          {game.words.map((item) => {
            const done = game.found.includes(item.w);
            return (
              <Text key={item.w} style={[styles.word, done ? styles.wordDone : null]} testID={`wordSearch-word-${item.w}`}>
                {item.w}
              </Text>
            );
          })}
        </View>

        <Cardboard width={board} height={board} radius={GRID.radius} shadow={GRID.shadow} from={GRID.color} to={GRID.color}>
          <View style={{ width: board, height: board }} testID="wordSearch-board">
            {game.cells.map((letter, index) => {
              const selected = game.firstCell === index;
              const found = isCellFound(game, index);
              const hinted = hintCell === index;
              return (
                <Pressable
                  key={index}
                  onPress={() => pressCell(index)}
                  accessibilityRole="button"
                  accessibilityLabel={letter}
                  accessibilityState={{ selected }}
                  style={[
                    styles.cell,
                    wordSearchCellOrigin(index, n, cell),
                    { width: cell, height: cell, backgroundColor: selected ? CELL.selected : found ? CELL.found : CELL.color },
                  ]}
                  testID={`wordSearch-cell-${index}`}
                >
                  <Text fixed style={styles.letter}>{letter}</Text>
                  {hinted ? <View style={styles.hintRing} pointerEvents="none" testID={`wordSearch-hint-${index}`} /> : null}
                </Pressable>
              );
            })}
          </View>
        </Cardboard>

        <Text style={styles.note}>{t('pzTapWords')}</Text>
      </View>
    </PuzzleFrame>
  );
}

const styles = StyleSheet.create({
  content: { alignItems: 'center', gap: BODY_GAP },
  wordList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: WORD_LIST.gap,
    maxWidth: WORD_LIST.maxWidth,
  },
  word: {
    fontFamily: fontFamilies.bodyExtraBold,
    fontSize: 15,
    color: WORD_LIST.color,
  },
  wordDone: {
    textDecorationLine: 'line-through',
    opacity: 0.5,
  },
  cell: {
    position: 'absolute',
    borderRadius: CELL.radius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letter: {
    fontFamily: fontFamilies.bodyExtraBold,
    fontSize: CELL.fontSize,
    color: CELL.text,
  },
  hintRing: {
    position: 'absolute',
    top: HINT_RING.inset,
    right: HINT_RING.inset,
    bottom: HINT_RING.inset,
    left: HINT_RING.inset,
    borderRadius: Math.max(0, CELL.radius - HINT_RING.inset),
    borderWidth: HINT_RING.width,
    borderColor: HINT_RING.color,
  },
  note: {
    fontFamily: fontFamilies.body,
    fontSize: DIF_NOTE.size,
    lineHeight: DIF_NOTE.size * DIF_NOTE.lineHeight,
    color: DIF_NOTE.caption,
    textAlign: 'center',
    marginTop: 2,
  },
});
