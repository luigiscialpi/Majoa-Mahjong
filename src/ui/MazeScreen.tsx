import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Text } from './AppText';
import type { SaveStore } from '../application/saveStore';
import { MAZE_HINT_MS, MAZE_WIN_DELAY_MS, canRefundMaze, createMaze, directionTarget, hintMaze, isMazeWon, mazeGoal, mazeStars, stepMaze, type MazeDirection, type MazeState } from '../domain/mazePuzzle';
import type { Progress } from '../domain/progress';
import type { PuzzleDifficulty } from '../domain/puzzles';
import { levelPalette } from '../infrastructure/content/legacyThemes';
import { ANIMAL_DESIGNS } from '../infrastructure/content/puzzleAnimals';
import { useTranslation } from '../infrastructure/i18n';
import { Cardboard } from './Cardboard';
import { GOAL_SIZE, HINT_INSET, HINT_WIDTH, MAZE_COLORS, PANEL_RADIUS, PANEL_SHADOW, SWIPE_MIN_DISTANCE, WALL, WALL_COLOR, mazeCellSize, mazePanelSize, playerSize } from './mazeGeometry';
import { MiniTile } from './miniTiles';
import { PuzzleFrame } from './PuzzleFrame';
import { useTileSvgs } from './svgs';
import { usePuzzleHint } from './usePuzzleHint';
import { usePuzzleSession } from './usePuzzleSession';
import { useTimedFlag } from './useTimedFlag';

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

const WALL_SIDES = ['top', 'right', 'bottom', 'left'] as const;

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

  /** Swipe sul pannello: un passo lungo l'asse prevalente (soglia `SWIPE_MIN_DISTANCE`). */
  const swipe = Gesture.Pan()
    .runOnJS(true)
    .maxPointers(1)
    .minDistance(SWIPE_MIN_DISTANCE)
    .onEnd((e) => {
      const dx = e.translationX;
      const dy = e.translationY;
      if (Math.hypot(dx, dy) < SWIPE_MIN_DISTANCE) return;
      const direction: MazeDirection = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      go(directionTarget(game, direction));
    });

  return (
    <PuzzleFrame prefix="maze" title={t('pz_maze')} session={session} info={t('pzInfoMoves', { n: game.moves })} infoTestID="maze-moves" hintsUsed={game.hintsUsed} onHint={hint} note={note}>
      <ScrollView contentContainerStyle={styles.content}>
        <GestureDetector gesture={swipe}>
          <View testID="maze-swipe-area">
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
                            },
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={t('pzCell', { n: k + 1 })}
                          accessibilityState={{ selected: here }}
                          testID={`maze-cell-${k}`}
                        >
                          {WALL_SIDES.map((side) => (walls[side] ? <View key={side} pointerEvents="none" style={[styles.wall, wallStyles[side]]} testID={`maze-wall-${k}-${side}`} /> : null))}
                          {here ? <MiniTile slot={game.design} svgs={svgs ?? []} palette={palette} width={playerSize(cell)} height={playerSize(cell)} flat /> : k === goal ? <Text fixed style={styles.goal}>⭐</Text> : null}
                          {hintOn && hinted.includes(k) ? <View pointerEvents="none" style={styles.hint} testID={`maze-hint-${k}`} /> : null}
                        </Pressable>
                      );
                    })}
                  </View>
                ))}
              </View>
            </Cardboard>
          </View>
        </GestureDetector>
      </ScrollView>
    </PuzzleFrame>
  );
}

const styles = StyleSheet.create({
  content: { alignItems: 'center', gap: 16, paddingBottom: 16 },
  grid: { padding: 6 },
  row: { flexDirection: 'row' },
  // Ogni casella disegna i muri presenti come barre piene (evita i tagli obliqui dei bordi RN quando un lato è trasparente)
  cell: { alignItems: 'center', justifyContent: 'center' },
  wall: { position: 'absolute', backgroundColor: WALL_COLOR },
  goal: { fontSize: GOAL_SIZE },
  hint: { position: 'absolute', top: HINT_INSET, left: HINT_INSET, right: HINT_INSET, bottom: HINT_INSET, borderWidth: HINT_WIDTH, borderColor: MAZE_COLORS.hint },
});

const wallStyles = StyleSheet.create({
  top: { top: 0, left: 0, right: 0, height: WALL },
  right: { top: 0, bottom: 0, right: 0, width: WALL },
  bottom: { bottom: 0, left: 0, right: 0, height: WALL },
  left: { top: 0, bottom: 0, left: 0, width: WALL },
});
