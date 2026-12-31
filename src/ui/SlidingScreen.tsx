import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from './AppText';
import type { SaveStore } from '../application/saveStore';
import type { Progress } from '../domain/progress';
import type { PuzzleDifficulty } from '../domain/puzzles';
import { SLIDING_SHUFFLE_STEPS, SLIDING_WIN_DELAY_MS, canRefundSliding, createSliding, hintSliding, isSlidingWon, moveSliding, slidingBlank, slidingStars, type SlidingState } from '../domain/slidingPuzzle';
import { ANIMAL_DESIGNS } from '../infrastructure/content/puzzleAnimals';
import { useTranslation } from '../infrastructure/i18n';
import { PuzzleFrame } from './PuzzleFrame';
import { SlidingBoard } from './SlidingBoard';
import { CARD_RADIUS, CARD_SHADOW } from './slidingGeometry';
import { useTileSvgs } from './svgs';
import { colors } from './theme/colors';
import { fontFamilies } from './theme/typography';
import { usePuzzleHint } from './usePuzzleHint';
import { usePuzzleSession } from './usePuzzleSession';

const SIDE = 16;
const MAX_BOARD = 360;
const MODEL_SIZE = 80;

export type SlidingScreenProps = {
  difficulty: PuzzleDifficulty;
  store: SaveStore;
  progress: Progress;
  /** Aggiorna i progressi in memoria dopo costo, rimborso o vittoria. */
  onProgress: (progress: Progress) => void;
  onExit: () => void;
  /** Seme della partita; assente: casuale. I test lo fissano. */
  seed?: number;
};

/** Puzzle scorrevole: la partita con le regole di `slidingPuzzle.ts` dentro la cornice comune dei rompicapi (`PuzzleFrame`). */
export function SlidingScreen({ difficulty, store, progress, onProgress, onExit, seed }: SlidingScreenProps) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const svgs = useTileSvgs();
  const [game, setGame] = useState<SlidingState>(() => createSliding(difficulty, ANIMAL_DESIGNS, seed ?? Math.floor(Math.random() * 2 ** 31)));
  /** Le due caselle dell'aiuto: dove sta il pezzo e dove deve andare; si spengono alla prossima mossa. */
  const [hinted, setHinted] = useState<{ from: number; to: number } | null>(null);
  const session = usePuzzleSession({ id: 'sliding', difficulty, store, progress, onProgress, onExit, canRefund: canRefundSliding(game) });
  const { phase, finish, audio } = session;
  const { note, report } = usePuzzleHint(audio);
  const won = isSlidingWon(game);
  const playing = phase === 'playing' && !won;
  const { columns, rows } = game;
  const blank = slidingBlank(game);
  const svg = svgs?.[game.design] ?? null;

  useEffect(() => {
    if (!won || phase !== 'playing') return;
    const timer = setTimeout(() => finish(slidingStars(game.moves, SLIDING_SHUFFLE_STEPS[difficulty]), game.hintsUsed > 0), SLIDING_WIN_DELAY_MS);
    return () => clearTimeout(timer);
  }, [won, phase, finish, difficulty, game.moves, game.hintsUsed]);

  /** Un pezzo che si muove fa `select`; una casella che non è accanto al vuoto (o è il vuoto) fa `blocked`. */
  const press = (cell: number) => {
    const next = moveSliding(game, cell);
    if (next === game) {
      audio.blocked();
      return;
    }
    audio.select();
    setGame(next);
    setHinted(null);
  };

  const hint = () => {
    const next = hintSliding(game);
    if (next) {
      setGame(next.state);
      setHinted({ from: next.from, to: next.to });
    }
    report(next ? t('aidSlide', { n: next.piece + 1 }) : null, game.hintsUsed);
  };

  const size = Math.min(width - 2 * SIDE, MAX_BOARD);
  const cellW = size / columns;
  const cellH = size / rows;

  return (
    <PuzzleFrame prefix="sliding" title={t('pz_slide')} session={session} info={t('pzInfoMoves', { n: game.moves })} infoTestID="sliding-moves" hintsUsed={game.hintsUsed} onHint={hint} note={note}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.model}>
          <SlidingBoard svg={svg} size={MODEL_SIZE} columns={columns} rows={rows} board={game.board.map((_, i) => i)} drawBlank gap={0} />
          <Text style={styles.modelText}>{t('pzModel')}</Text>
        </View>
        <View style={{ width: size, height: size + CARD_SHADOW }} testID="sliding-board">
          <SlidingBoard svg={svg} size={size} columns={columns} rows={rows} board={game.board} />
          {game.board.map((piece, cell) => (
            <Pressable
              key={cell}
              onPress={() => press(cell)}
              disabled={!playing}
              style={[styles.cell, { left: (cell % columns) * cellW, top: Math.floor(cell / columns) * cellH, width: cellW, height: cellH }, hinted && (cell === hinted.from || cell === hinted.to) ? styles.cellHint : null]}
              accessibilityRole="button"
              accessibilityLabel={t('pzCell', { n: cell + 1 })}
              accessibilityState={{ selected: hinted !== null && (cell === hinted.from || cell === hinted.to) }}
              testID={`sliding-cell-${cell}`}
            >
              {piece === blank ? null : <Text fixed style={styles.number}>{piece + 1}</Text>}
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </PuzzleFrame>
  );
}

const styles = StyleSheet.create({
  content: { alignItems: 'center', gap: 16, paddingBottom: 16 },
  model: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  modelText: { fontFamily: fontFamilies.body, fontSize: 14, color: colors.inkSoft },
  cell: { position: 'absolute' },
  cellHint: { borderWidth: 3, borderColor: colors.accent, borderRadius: CARD_RADIUS },
  number: { position: 'absolute', left: 4, top: 2, minWidth: 18, textAlign: 'center', paddingHorizontal: 3, borderRadius: 9, borderWidth: 0, overflow: 'hidden', backgroundColor: 'rgba(0,0,0,0.55)', color: '#ffffff', fontFamily: fontFamilies.bodyBold, fontSize: 12 },
});
