import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from './AppText';
import type { SaveStore } from '../application/saveStore';
import {
  DOTS_HINT_MS,
  DOTS_MESSAGE_MS,
  DOTS_VIEW,
  DOTS_WIN_DELAY_MS,
  canRefundDots,
  createDots,
  dotsStars,
  hintDot,
  isDotsWon,
  minSpacing,
  tapDot,
  type DotsState,
} from '../domain/dotsPuzzle';
import type { Progress } from '../domain/progress';
import type { PuzzleDifficulty } from '../domain/puzzles';
import { ANIMAL_DESIGNS } from '../infrastructure/content/puzzleAnimals';
import { useTranslation } from '../infrastructure/i18n';
import { Cardboard } from './Cardboard';
import { DotsBoard } from './DotsBoard';
import { DOT, PANEL, dotHitSlop, dotsBoardSize } from './dotsGeometry';
import { PuzzleFrame } from './PuzzleFrame';
import { useTileSvgs } from './svgs';
import { usePuzzleSession } from './usePuzzleSession';
import { useTimedMessage } from './useTimedMessage';

export type DotsScreenProps = {
  difficulty: PuzzleDifficulty;
  store: SaveStore;
  progress: Progress;
  /** Aggiorna i progressi in memoria dopo costo, rimborso o vittoria. */
  onProgress: (progress: Progress) => void;
  onExit: () => void;
  /** Seme della partita; assente: casuale. I test lo fissano. */
  seed?: number;
};

/** Unisci i puntini: le regole di `dotsPuzzle.ts` nella cornice comune dei rompicapi (`PuzzleFrame`). */
export function DotsScreen({ difficulty, store, progress, onProgress, onExit, seed }: DotsScreenProps) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const svgs = useTileSvgs();
  const [game, setGame] = useState<DotsState>(() => createDots(difficulty, ANIMAL_DESIGNS, seed ?? Math.floor(Math.random() * 2 ** 31)));
  /** Il punto cerchiato dall'aiuto; un oggetto nuovo a ogni aiuto, così il tempo riparte. */
  const [hinted, setHinted] = useState<{ dot: number } | null>(null);
  const session = usePuzzleSession({ id: 'dots', difficulty, store, progress, onProgress, onExit, canRefund: canRefundDots(game) });
  const { phase, finish, audio } = session;
  const { message, show } = useTimedMessage();
  const won = isDotsWon(game);
  const playing = phase === 'playing' && !won;

  useEffect(() => {
    if (!hinted) return;
    const timer = setTimeout(() => setHinted(null), DOTS_HINT_MS);
    return () => clearTimeout(timer);
  }, [hinted]);

  useEffect(() => {
    if (!won || phase !== 'playing') return;
    const timer = setTimeout(() => finish(dotsStars(game), game.hintsUsed > 0), DOTS_WIN_DELAY_MS);
    return () => clearTimeout(timer);
  }, [won, phase, finish, game]);

  const tap = (index: number) => {
    const { state, outcome } = tapDot(game, index);
    if (outcome === 'ignored') return;
    setGame(state);
    if (outcome === 'right') audio.select();
    else audio.blocked();
  };

  const hint = () => {
    if (!playing) return;
    const result = hintDot(game);
    if (!result) {
      audio.blocked();
      show(t('aidNone'));
      return;
    }
    setGame(result.state);
    setHinted({ dot: result.dot });
    audio.select();
    show(t('aidDots', { n: result.dot + 1 }), DOTS_MESSAGE_MS);
  };

  const board = dotsBoardSize(width);
  const scale = board / DOTS_VIEW;
  const slop = dotHitSlop(minSpacing(game.points), game.radius, board);
  const total = game.points.length;

  return (
    <PuzzleFrame prefix="dots" title={t('pz_dots')} session={session} info={t('pzInfoDots', { a: Math.min(game.next + 1, total), b: total })} infoTestID="dots-progress" hintsUsed={game.hintsUsed} onHint={hint} note={message}>
      <View style={styles.content}>
        <Cardboard width={board} height={board} radius={PANEL.radius} shadow={PANEL.shadow} from={PANEL.color} to={PANEL.color}>
          <View style={{ width: board, height: board }} testID="dots-board">
            <DotsBoard size={board} points={game.points} joined={game.next} won={won} svg={svgs?.[game.design] ?? null} />
            {game.points.map(([x, y], i) => {
              const ring = hinted?.dot === i;
              const stroke = ring ? DOT.hintStroke : DOT.stroke;
              // il bordo SVG sta a cavallo del cerchio: il diametro esterno è 2r più lo spessore
              const side = (2 * game.radius + stroke) * scale;
              return (
                <Pressable
                  key={i}
                  onPress={() => tap(i)}
                  disabled={!playing}
                  hitSlop={slop}
                  accessibilityRole="button"
                  accessibilityLabel={t('pzDot', { n: i + 1 })}
                  testID={`dots-dot-${i}`}
                  style={[
                    styles.dot,
                    {
                      left: x * scale - side / 2,
                      top: y * scale - side / 2,
                      width: side,
                      height: side,
                      borderRadius: side / 2,
                      borderWidth: stroke * scale,
                      borderColor: ring ? DOT.hint : DOT.ink,
                      backgroundColor: i < game.next ? DOT.done : i === game.next ? DOT.next : DOT.fill,
                      opacity: won ? DOT.wonOpacity : 1,
                    },
                  ]}
                >
                  <Text style={[styles.number, { fontSize: game.radius * DOT.textScale * scale }]} allowFontScaling={false} fixed>
                    {i + 1}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Cardboard>
      </View>
    </PuzzleFrame>
  );
}

const styles = StyleSheet.create({
  content: { alignItems: 'center' },
  dot: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  // `serif` di sistema al posto di Georgia, che su Android non c'è
  number: { fontFamily: 'serif', fontWeight: '800', color: DOT.ink, includeFontPadding: false, textAlign: 'center' },
});
