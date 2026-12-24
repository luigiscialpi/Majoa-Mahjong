import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { SaveStore } from '../application/saveStore';
import {
  JARS_ERROR_MS,
  JARS_HINT_MS,
  JARS_PICK_MS,
  JARS_WIN_DELAY_MS,
  canRefundJars,
  createJars,
  hintJars,
  isJarsWon,
  jarsStars,
  tapJar,
  undoJar,
  type JarMove,
  type JarsState,
} from '../domain/jarsPuzzle';
import type { Progress } from '../domain/progress';
import type { PuzzleDifficulty } from '../domain/puzzles';
import { levelPalette } from '../infrastructure/content/legacyThemes';
import { ANIMAL_DESIGNS } from '../infrastructure/content/puzzleAnimals';
import { useTranslation } from '../infrastructure/i18n';
import { CARDBOARD } from './cardboardStyle';
import { useCardboardUri } from './cardboardImage';
import { FlatButton } from './FlatButton';
import { BALL, BALL_WIDTH, HINT_RING_OUTSET, JAR, JARS_ROW, JAR_COLORS, UNDO_BUTTON } from './jarsGeometry';
import { MiniTile } from './miniTiles';
import { PuzzleFrame } from './PuzzleFrame';
import { BODY_GAP, HINT_RING } from './puzzleLayout';
import { useTileSvgs } from './svgs';
import { fontFamilies } from './theme/typography';
import { usePuzzleSession } from './usePuzzleSession';
import { useTimedMessage } from './useTimedMessage';

export type JarsScreenProps = {
  difficulty: PuzzleDifficulty;
  store: SaveStore;
  progress: Progress;
  /** Aggiorna i progressi in memoria dopo costo, rimborso o vittoria. */
  onProgress: (progress: Progress) => void;
  onExit: () => void;
  /** Seme della partita; assente: casuale. I test lo fissano. */
  seed?: number;
};

/** Un animale nel barattolo: il disco di cartone ellittico (`.jar i`) con l'animale sopra, che può uscirne come nell'originale. */
function Ball({ design, testID }: { design: number; testID: string }) {
  const svgs = useTileSvgs();
  const palette = levelPalette(1);
  // Il gradiente del cartone senza angoli (raggio 0): il disco lo ritaglia come ellisse
  const uri = useCardboardUri({ width: BALL_WIDTH, height: BALL.height, radius: 0, from: CARDBOARD.from, to: CARDBOARD.to, angle: CARDBOARD.angle });
  return (
    <View style={styles.ball}>
      {/* `borderWidth` esplicito con `overflow: 'hidden'` (`docs/rendering.md`) */}
      <View style={styles.disc}>
        {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} onError={(event) => console.warn(`[cardboard] immagine non decodificata: ${String(event.nativeEvent?.error)}`)} /> : null}
      </View>
      <MiniTile slot={design} svgs={svgs ?? []} palette={palette} width={BALL_WIDTH} height={BALL.height} flat testID={testID} />
    </View>
  );
}

/** Smista i barattoli: la partita con le regole di `jarsPuzzle.ts` dentro la cornice comune dei rompicapi (`PuzzleFrame`). */
export function JarsScreen({ difficulty, store, progress, onProgress, onExit, seed }: JarsScreenProps) {
  const { t } = useTranslation();
  const [game, setGame] = useState<JarsState>(() => createJars(difficulty, ANIMAL_DESIGNS, seed ?? Math.floor(Math.random() * 2 ** 31)));
  /** I due barattoli dell'aiuto, che lampeggiano; un oggetto nuovo a ogni aiuto, così il tempo riparte se lo si chiede ancora. */
  const [hinted, setHinted] = useState<{ move: JarMove } | null>(null);
  const session = usePuzzleSession({ id: 'jars', difficulty, store, progress, onProgress, onExit, canRefund: canRefundJars(game) });
  const { phase, finish, audio } = session;
  const { message, show, clear } = useTimedMessage();
  const won = isJarsWon(game);
  const playing = phase === 'playing' && !won;

  useEffect(() => {
    if (!hinted) return;
    const timer = setTimeout(() => setHinted(null), JARS_HINT_MS);
    return () => clearTimeout(timer);
  }, [hinted]);

  useEffect(() => {
    if (!won || phase !== 'playing') return;
    const timer = setTimeout(() => finish(jarsStars(game), game.hintsUsed > 0), JARS_WIN_DELAY_MS);
    return () => clearTimeout(timer);
  }, [won, phase, finish, game]);

  /** Il primo tocco alza il barattolo, il secondo sposta; i suoni e i messaggi sono quelli dell'originale. */
  const tap = (jar: number) => {
    const { state, outcome } = tapJar(game, jar);
    setGame(state);
    if (outcome === 'picked') {
      audio.select();
      show(t('jarsPick'), JARS_PICK_MS);
    } else if (outcome === 'empty') {
      show(t('jarsEmpty'), JARS_PICK_MS);
    } else if (outcome === 'full') {
      audio.blocked();
      show(t('jarsFull'), JARS_ERROR_MS);
    } else if (outcome === 'different') {
      audio.blocked();
      show(t('jarsDiff'), JARS_ERROR_MS);
    } else if (outcome === 'moved') {
      audio.match();
      clear();
    }
  };

  const undo = () => {
    if (!playing) return;
    const next = undoJar(game);
    if (next === game) return;
    setGame(next);
    audio.undo();
  };

  const hint = () => {
    if (!playing) return;
    const result = hintJars(game);
    if (!result) {
      audio.blocked();
      show(t('aidNone'));
      return;
    }
    setGame(result.state);
    audio.select();
    setHinted(result.move ? { move: result.move } : null);
    show(result.move ? t('aidJars', { a: result.move[0] + 1, b: result.move[1] + 1 }) : t('aidJarsUndo'), JARS_HINT_MS);
  };

  return (
    <PuzzleFrame prefix="jars" title={t('pz_jars')} session={session} info={t('pzInfoMoves', { n: game.moves })} infoTestID="jars-moves" hintsUsed={game.hintsUsed} onHint={hint} note={message}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.row}>
          {game.jars.map((jar, k) => {
            const selected = game.selected === k;
            return (
              <View key={k} style={[styles.slot, selected ? { transform: [{ translateY: -JAR.lift }] } : null]} testID={`jars-slot-${k}`}>
                <Pressable
                  onPress={() => tap(k)}
                  disabled={!playing}
                  style={[styles.jar, selected ? { borderColor: JAR_COLORS.selected } : null]}
                  accessibilityRole="button"
                  accessibilityLabel={t('pzJar', { n: k + 1 })}
                  accessibilityState={{ selected }}
                  testID={`jars-jar-${k}`}
                >
                  {jar.map((kind, i) => (
                    <Ball key={i} design={game.designs[kind]} testID={`jars-ball-${k}-${i}`} />
                  ))}
                </Pressable>
                {hinted?.move.includes(k) ? <View pointerEvents="none" style={styles.hint} testID={`jars-hint-${k}`} /> : null}
              </View>
            );
          })}
        </View>
        <FlatButton
          width={UNDO_BUTTON.width}
          height={UNDO_BUTTON.height}
          radius={UNDO_BUTTON.radius}
          shadow={UNDO_BUTTON.shadow}
          label={`↩️ ${t('undo')}`}
          size={UNDO_BUTTON.size}
          fontFamily={fontFamilies.bodyBold}
          onPress={undo}
          accessibilityLabel={t('undo')}
          testID="jars-undo"
        />
      </ScrollView>
    </PuzzleFrame>
  );
}

const styles = StyleSheet.create({
  // Il barattolo scelto sale di 10: senza margine in alto lo taglierebbe lo scorrimento
  content: { alignItems: 'center', gap: BODY_GAP, paddingTop: JAR.lift, paddingBottom: UNDO_BUTTON.shadow + 16 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: JARS_ROW.gap, maxWidth: JARS_ROW.maxWidth },
  slot: { width: JAR.width, height: JAR.height },
  jar: {
    width: JAR.width,
    height: JAR.height,
    flexDirection: 'column-reverse',
    justifyContent: 'flex-start',
    gap: JAR.gap,
    padding: JAR.pad,
    borderWidth: JAR.border,
    borderColor: JAR_COLORS.border,
    borderTopLeftRadius: JAR.topRadius,
    borderTopRightRadius: JAR.topRadius,
    borderBottomLeftRadius: JAR.bottomRadius,
    borderBottomRightRadius: JAR.bottomRadius,
    backgroundColor: JAR_COLORS.fill,
  },
  ball: { width: BALL_WIDTH, height: BALL.height },
  disc: { position: 'absolute', left: 0, top: 0, width: BALL_WIDTH, height: BALL.height, borderRadius: '50%', borderWidth: 0, overflow: 'hidden', backgroundColor: CARDBOARD.from },
  // `.jar.hintA`: anello di 4 a 2 dal bordo, fuori dal barattolo (`outline-offset: 2px`); gli angoli seguono quelli del barattolo
  hint: {
    position: 'absolute',
    top: -HINT_RING_OUTSET,
    left: -HINT_RING_OUTSET,
    right: -HINT_RING_OUTSET,
    bottom: -HINT_RING_OUTSET,
    borderWidth: HINT_RING.width,
    borderColor: HINT_RING.color,
    borderTopLeftRadius: JAR.topRadius + HINT_RING_OUTSET,
    borderTopRightRadius: JAR.topRadius + HINT_RING_OUTSET,
    borderBottomLeftRadius: JAR.bottomRadius + HINT_RING_OUTSET,
    borderBottomRightRadius: JAR.bottomRadius + HINT_RING_OUTSET,
  },
});
