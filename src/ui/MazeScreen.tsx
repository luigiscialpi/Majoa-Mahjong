import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { SaveStore } from '../application/saveStore';
import { MAZE_HINT_MS, MAZE_WIN_DELAY_MS, canRefundMaze, createMaze, directionTarget, hintMaze, isMazeWon, mazeGoal, mazeStars, stepMaze, type MazeDirection, type MazeState } from '../domain/mazePuzzle';
import type { Progress } from '../domain/progress';
import type { PuzzleDifficulty } from '../domain/puzzles';
import { levelPalette } from '../infrastructure/content/legacyThemes';
import { ANIMAL_DESIGNS } from '../infrastructure/content/puzzleAnimals';
import { useTranslation } from '../infrastructure/i18n';
import { Cardboard } from './Cardboard';
import { ARROW, GOAL_SIZE, HINT_RING_OFFSET, HINT_WIDTH, MAZE_COLORS, PANEL_RADIUS, PANEL_SHADOW, WALL, WALL_COLOR, mazeCellSize, mazePanelSize, playerSize } from './mazeGeometry';
import { MiniTile } from './miniTiles';
import { PuzzleFrame } from './PuzzleFrame';
import { useTileSvgs } from './svgs';
import { colors } from './theme/colors';
import { usePuzzleHint } from './usePuzzleHint';
import { usePuzzleSession } from './usePuzzleSession';
import { useTimedFlag } from './useTimedFlag';

const ARROWS: readonly { direction: MazeDirection; symbol: string }[] = [
  { direction: 'up', symbol: '↑' },
  { direction: 'left', symbol: '←' },
  { direction: 'right', symbol: '→' },
  { direction: 'down', symbol: '↓' },
];

export type MazeScreenProps = {
  difficulty: PuzzleDifficulty;
  store: SaveStore;
  progress: Progress;
  /** Aggiorna i progressi in memoria dopo costo, rimborso o vittoria. */
  onProgress: (progress: Progress) => void;
  onExit: () => void;
  /** Seme della partita; assente: casuale. I test lo fissano. */
  seed?: number;
};

const wallColor = (wall: boolean) => (wall ? WALL_COLOR : 'transparent');

/** Labirinto: la partita con le regole di `mazePuzzle.ts` dentro la cornice comune dei rompicapi (`PuzzleFrame`). */
export function MazeScreen({ difficulty, store, progress, onProgress, onExit, seed }: MazeScreenProps) {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const svgs = useTileSvgs();
  const palette = levelPalette(1);
  const [game, setGame] = useState<MazeState>(() => createMaze(difficulty, ANIMAL_DESIGNS, seed ?? Math.floor(Math.random() * 2 ** 31)));
  /** Le caselle dell'ultimo aiuto, accese per 3 s o fino alla mossa dopo. */
  const [hinted, setHinted] = useState<readonly number[]>([]);
  const [hintOn, flashHint] = useTimedFlag(MAZE_HINT_MS);
  const session = usePuzzleSession({ id: 'maze', difficulty, store, progress, onProgress, onExit, canRefund: canRefundMaze(game) });
  const { phase, finish, audio } = session;
  const { note, report } = usePuzzleHint(audio);
  const won = isMazeWon(game);
  const playing = phase === 'playing' && !won;

  useEffect(() => {
    if (!won || phase !== 'playing') return;
    const timer = setTimeout(() => finish(mazeStars(game.moves, game.shortest), game.hintsUsed > 0), MAZE_WIN_DELAY_MS);
    return () => clearTimeout(timer);
  }, [won, phase, finish, game.moves, game.shortest, game.hintsUsed]);

  /** Una mossa: va nella casella (`select`) o, se c'è un muro o non è accanto, `blocked` senza contare niente. */
  const go = (to: number) => {
    if (!playing) return;
    const next = stepMaze(game, to);
    if (next === game) {
      audio.blocked();
      return;
    }
    audio.select();
    setGame(next);
    setHinted([]);
  };

  const hint = () => {
    const next = hintMaze(game);
    if (next) {
      setGame(next.state);
      setHinted(next.path);
      flashHint();
    }
    report(next ? t('aidMaze') : null, game.hintsUsed);
  };

  const cell = mazeCellSize(game.size, width, height);
  const panel = mazePanelSize(game.size, cell);
  const goal = mazeGoal(game.size);

  return (
    <PuzzleFrame prefix="maze" title={t('pz_maze')} session={session} info={t('pzInfoMoves', { n: game.moves })} infoTestID="maze-moves" hintsUsed={game.hintsUsed} onHint={hint} note={note}>
      <ScrollView contentContainerStyle={styles.content}>
        <Cardboard width={panel} height={panel} radius={PANEL_RADIUS} shadow={PANEL_SHADOW} from={MAZE_COLORS.panel} to={MAZE_COLORS.panel}>
          <View style={styles.grid}>
            {Array.from({ length: game.size }, (_, row) => (
              <View key={row} style={styles.row}>
                {Array.from({ length: game.size }, (_, col) => {
                  const k = row * game.size + col;
                  const walls = game.walls[k];
                  const here = k === game.position;
                  return (
                    <Pressable
                      key={k}
                      onPress={() => go(k)}
                      style={[
                        styles.cell,
                        {
                          width: cell,
                          height: cell,
                          backgroundColor: here ? MAZE_COLORS.here : k === goal ? MAZE_COLORS.goal : MAZE_COLORS.cell,
                          borderTopColor: wallColor(walls.top),
                          borderRightColor: wallColor(walls.right),
                          borderBottomColor: wallColor(walls.bottom),
                          borderLeftColor: wallColor(walls.left),
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={t('pzCell', { n: k + 1 })}
                      accessibilityState={{ selected: here }}
                      testID={`maze-cell-${k}`}
                    >
                      {here ? <MiniTile slot={game.design} svgs={svgs ?? []} palette={palette} width={playerSize(cell)} height={playerSize(cell)} flat /> : k === goal ? <Text style={styles.goal}>⭐</Text> : null}
                      {hintOn && hinted.includes(k) ? <View pointerEvents="none" style={styles.hint} testID={`maze-hint-${k}`} /> : null}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        </Cardboard>
        <View style={styles.arrows}>
          {ARROWS.map(({ direction, symbol }) => (
            <Cardboard key={direction} width={ARROW.width} height={ARROW.height} radius={ARROW.radius} shadow={ARROW.shadow} from={colors.btn} to={colors.btn} shadowColor={colors.btnShadow}>
              <Pressable onPress={() => go(directionTarget(game, direction))} style={styles.arrow} accessibilityRole="button" accessibilityLabel={symbol} testID={`maze-arrow-${direction}`}>
                <Text style={styles.arrowText}>{symbol}</Text>
              </Pressable>
            </Cardboard>
          ))}
        </View>
      </ScrollView>
    </PuzzleFrame>
  );
}

const styles = StyleSheet.create({
  content: { alignItems: 'center', gap: 16, paddingBottom: 16 },
  grid: { padding: 6 },
  row: { flexDirection: 'row' },
  // Ogni casella disegna i suoi quattro muri come bordo (due caselle accanto con un muro in mezzo ne mostrano due, come nell'originale)
  cell: { borderTopWidth: WALL, borderRightWidth: WALL, borderBottomWidth: WALL, borderLeftWidth: WALL, alignItems: 'center', justifyContent: 'center' },
  goal: { fontSize: GOAL_SIZE },
  hint: { position: 'absolute', top: HINT_RING_OFFSET, left: HINT_RING_OFFSET, right: HINT_RING_OFFSET, bottom: HINT_RING_OFFSET, borderWidth: HINT_WIDTH, borderColor: MAZE_COLORS.hint },
  arrows: { flexDirection: 'row', gap: ARROW.gap, justifyContent: 'center', paddingBottom: ARROW.shadow },
  // `borderWidth` esplicito con `overflow: 'hidden'` (`docs/rendering.md`); il fondo è il cartone dietro
  arrow: { width: ARROW.width, height: ARROW.height, borderRadius: ARROW.radius, borderWidth: 0, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  arrowText: { fontSize: ARROW.size, fontWeight: '700', color: colors.btnInk },
});
