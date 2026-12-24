import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import type { SaveStore } from '../application/saveStore';
import { MISSING_CORRECT_MS, MISSING_ERROR_MS, MISSING_WIN_DELAY_MS, advanceMissing, canRefundMissing, createMissing, hintMissing, isMissingWon, pickOption, type MissingState } from '../domain/missingPiece';
import type { Progress } from '../domain/progress';
import { starsByErrors, type PuzzleDifficulty } from '../domain/puzzles';
import { ANIMAL_COLORS, ANIMAL_DESIGNS } from '../infrastructure/content/puzzleAnimals';
import { useTranslation } from '../infrastructure/i18n';
import { Cardboard } from './Cardboard';
import { MissingDrawing, MissingOption } from './MissingPictures';
import { PuzzleFrame } from './PuzzleFrame';
import { ShakeView } from './ShakeView';
import { useTileSvgs } from './svgs';
import { usePuzzleHint } from './usePuzzleHint';
import { usePuzzleSession } from './usePuzzleSession';

const SIDE = 16;
/** Il disegno grande è largo il 70% dello schermo, al massimo 260 dp, con 6 dp di margine dentro la cornice (`.qbig`). */
const DRAWING_SHARE = 0.7;
const DRAWING_MAX = 260;
const DRAWING_PAD = 6;
/** Il fondo di cartone: disegno `.qbig` (raggio 16, ombra di 6 dp) e risposte `.opt` (raggio 14, ombra di 4 dp). */
const PANEL_RADIUS = 16;
const PANEL_SHADOW = 6;
const OPTION_RADIUS = 14;
const OPTION_SHADOW = 4;
/** Le risposte: al massimo 340 dp in due colonne (3 colonne con 6 risposte) e 4 dp tra il riquadro e il disegno (`.opts`, `.opt`). */
const OPTIONS_MAX = 360;
const OPTION_PAD = 4;
const GOOD = '#1fbf5a';
const BAD = '#ff5252';
/** Una risposta tolta dall'aiuto resta visibile ma spenta (`.opt.out`). */
const OUT_OPACITY = 0.22;

export type MissingScreenProps = {
  difficulty: PuzzleDifficulty;
  store: SaveStore;
  progress: Progress;
  /** Aggiorna i progressi in memoria dopo costo, rimborso o vittoria. */
  onProgress: (progress: Progress) => void;
  onExit: () => void;
  /** Seme della partita; assente: casuale. I test lo fissano. */
  seed?: number;
};

/** Pezzo mancante: la partita con le regole di `missingPiece.ts` dentro la cornice comune dei rompicapi (`PuzzleFrame`). */
export function MissingScreen({ difficulty, store, progress, onProgress, onExit, seed }: MissingScreenProps) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const svgs = useTileSvgs();
  const [game, setGame] = useState<MissingState>(() => createMissing(difficulty, ANIMAL_DESIGNS, ANIMAL_COLORS, seed ?? Math.floor(Math.random() * 2 ** 31)));
  /** La risposta sbagliata che lampeggia in rosso. */
  const [wrong, setWrong] = useState(-1);
  /** Quante volte ogni risposta è stata sbagliata: a ogni aumento scuote. */
  const [shakes, setShakes] = useState<readonly number[]>([]);
  const session = usePuzzleSession({ id: 'missingPiece', difficulty, store, progress, onProgress, onExit, canRefund: canRefundMissing(game) });
  const { phase, finish, audio } = session;
  const { note, report } = usePuzzleHint(audio);
  const won = isMissingWon(game);
  const total = game.questions.length;
  // A partita vinta resta la domanda dell'ultima risposta
  const question = game.questions[Math.min(game.current, total - 1)];

  useEffect(() => {
    if (wrong < 0) return;
    const timer = setTimeout(() => setWrong(-1), MISSING_ERROR_MS);
    return () => clearTimeout(timer);
  }, [wrong]);

  useEffect(() => {
    if (game.lock !== 'correct') return;
    const timer = setTimeout(() => setGame(advanceMissing), MISSING_CORRECT_MS);
    return () => clearTimeout(timer);
  }, [game.lock]);

  useEffect(() => {
    if (!won || phase !== 'playing') return;
    const timer = setTimeout(() => finish(starsByErrors(game.errors), game.hintsUsed > 0), MISSING_WIN_DELAY_MS);
    return () => clearTimeout(timer);
  }, [won, phase, finish, game.errors, game.hintsUsed]);

  /** Una risposta giusta fa `match`; una sbagliata `blocked`, lampeggia in rosso e scuote. */
  const pick = (index: number) => {
    const next = pickOption(game, index);
    if (next === game) return;
    setGame(next);
    if (next.errors > game.errors) {
      setWrong(index);
      setShakes((all) => Object.assign([...all], { [index]: (all[index] ?? 0) + 1 }));
      audio.blocked();
    } else audio.match();
  };

  const hint = () => {
    const next = hintMissing(game);
    if (next) setGame(next);
    report(next ? t('aidMissing') : null, game.hintsUsed);
  };

  const panel = Math.min(width * DRAWING_SHARE, DRAWING_MAX);
  const drawingWidth = panel - 2 * DRAWING_PAD;
  const panelHeight = (drawingWidth * 4) / 3 + 2 * DRAWING_PAD;
  const columns = question.options.length > 6 ? 4 : question.options.length > 4 ? 3 : 2;
  const gap = columns >= 3 ? 8 : 12;
  const gridWidth = Math.min(width - 2 * SIDE, OPTIONS_MAX);
  const cell = (gridWidth - gap * (columns - 1)) / columns;

  return (
    <PuzzleFrame prefix="missingPiece" title={t('pz_missing')} session={session} info={t('pzInfoMis', { a: Math.min(game.current + 1, total), b: total })} infoTestID="missingPiece-question" hintsUsed={game.hintsUsed} onHint={hint} note={note}>
      <ScrollView contentContainerStyle={styles.content}>
        <Cardboard width={panel} height={panelHeight} radius={PANEL_RADIUS} shadow={PANEL_SHADOW}>
          <View style={{ padding: DRAWING_PAD }}>
            <MissingDrawing svg={svgs?.[question.design] ?? null} width={drawingWidth} question={question} />
          </View>
        </Cardboard>
        <View style={[styles.options, { width: gridWidth, gap }]}>
          {question.options.map((design, i) => {
            const out = game.removed.includes(i);
            const good = i === question.correct && (game.lock === 'correct' || won);
            const bad = wrong === i;
            return (
              <ShakeView key={i} shakeKey={shakes[i] ?? 0}>
                <Cardboard width={cell} height={cell} radius={OPTION_RADIUS} shadow={OPTION_SHADOW} style={out ? styles.optionOut : null}>
                  <Pressable
                    onPress={() => pick(i)}
                    disabled={phase !== 'playing' || out}
                    style={[styles.option, { width: cell, height: cell }, good ? styles.optionGood : null, bad ? styles.optionBad : null]}
                    accessibilityRole="button"
                    accessibilityLabel={t('pzAnimal', { n: i + 1 })}
                    accessibilityState={{ disabled: out, selected: good }}
                    accessibilityValue={bad ? { text: t('pzWrong') } : undefined}
                    testID={`missingPiece-option-${i}`}
                  >
                    <MissingOption svg={svgs?.[design] ?? null} size={cell - 2 * OPTION_PAD} question={question} />
                  </Pressable>
                </Cardboard>
              </ShakeView>
            );
          })}
        </View>
      </ScrollView>
    </PuzzleFrame>
  );
}

const styles = StyleSheet.create({
  content: { alignItems: 'center', gap: 16, paddingBottom: 16 },
  options: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  // Il bordo di 4 dp prende il posto del margine: la risposta non cambia misura quando si colora; il fondo è il cartone dietro
  option: { borderRadius: OPTION_RADIUS, borderWidth: OPTION_PAD, borderColor: 'transparent', overflow: 'hidden' },
  optionOut: { opacity: OUT_OPACITY },
  optionGood: { borderColor: GOOD },
  optionBad: { borderColor: BAD },
});
