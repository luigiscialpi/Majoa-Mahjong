import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from './AppText';
import type { SaveStore } from '../application/saveStore';
import { MEMORY_HINT_MS, MEMORY_LAYOUTS, MEMORY_MISMATCH_MS, canRefundMemory, createMemory, flipCard, hintMemory, isFaceUp, isMemoryWon, memoryPairs, memoryStars, settle, type MemoryState } from '../domain/memoryPuzzle';
import type { Progress } from '../domain/progress';
import type { PuzzleDifficulty } from '../domain/puzzles';
import { levelPalette } from '../infrastructure/content/legacyThemes';
import { ANIMAL_DESIGNS } from '../infrastructure/content/puzzleAnimals';
import { useTranslation } from '../infrastructure/i18n';
import { Cardboard } from './Cardboard';
import { MiniTile } from './miniTiles';
import { PuzzleFrame } from './PuzzleFrame';
import { useTileSvgs } from './svgs';
import { fontFamilies } from './theme/typography';
import { usePuzzleHint } from './usePuzzleHint';
import { usePuzzleSession } from './usePuzzleSession';

/** Dopo l'ultima coppia, prima dell'esito (`puzWin(st,700)` dell'originale). */
const WIN_DELAY_MS = 700;
const GAP = 8;
const SIDE = 16;
/** Rapporto altezza/larghezza della carta: quello della faccia della miniatura (54/42). */
const CARD_RATIO = 54 / 42;
/** Il cartone delle carte (`.mcard`): raggio 12 e ombra piena di 4 dp, dorso viola a 145°, faccia crema, trovata a opacità .45 e senza ombra. */
const CARD_RADIUS = 12;
const CARD_SHADOW = 4;
const BACK_FROM = '#6d5cc9';
const BACK_TO = '#3e2f8e';
const DONE_OPACITY = 0.45;
/** Il «?» del dorso (`font-size:30px`, `.q{opacity:.9}`, bianco) e il margine del disegno sulla faccia (`svg{padding:3px}`). */
const MARK_SIZE = 30;
const MARK_OPACITY = 0.9;
const FACE_PAD = 3;

export type MemoryScreenProps = {
  difficulty: PuzzleDifficulty;
  store: SaveStore;
  progress: Progress;
  /** Aggiorna i progressi in memoria dopo costo, rimborso o vittoria. */
  onProgress: (progress: Progress) => void;
  onExit: () => void;
  /** Seme della partita; assente: casuale. I test lo fissano. */
  seed?: number;
};

/** Memory: la partita con le regole di `memoryPuzzle.ts` dentro la cornice comune dei rompicapi (`PuzzleFrame`). */
export function MemoryScreen({ difficulty, store, progress, onProgress, onExit, seed }: MemoryScreenProps) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const svgs = useTileSvgs();
  const palette = levelPalette(1);
  const [game, setGame] = useState<MemoryState>(() => createMemory(difficulty, ANIMAL_DESIGNS, seed ?? Math.floor(Math.random() * 2 ** 31)));
  const session = usePuzzleSession({ id: 'memory', difficulty, store, progress, onProgress, onExit, canRefund: canRefundMemory(game) });
  const { phase, finish, audio } = session;
  const { note, report } = usePuzzleHint(audio);

  useEffect(() => {
    if (game.lock === 'none') return;
    const timer = setTimeout(() => setGame((g) => settle(g)), game.lock === 'mismatch' ? MEMORY_MISMATCH_MS : MEMORY_HINT_MS);
    return () => clearTimeout(timer);
  }, [game.lock]);

  const won = isMemoryWon(game);
  useEffect(() => {
    if (!won || phase !== 'playing') return;
    const timer = setTimeout(() => finish(memoryStars(game.attempts, memoryPairs(difficulty)), game.hintsUsed > 0), WIN_DELAY_MS);
    return () => clearTimeout(timer);
  }, [won, phase, finish, difficulty, game.attempts, game.hintsUsed]);

  const hint = () => {
    const next = hintMemory(game);
    if (next) setGame(next);
    report(next ? t('aidMemory') : null, game.hintsUsed);
  };

  /** Ogni carta girata fa `select`; alla seconda si aggiunge `match` o `blocked` (e la vibrazione è solo quella dell'esito). */
  const flip = (index: number) => {
    const next = flipCard(game, index);
    if (next === game) return;
    setGame(next);
    const second = game.up.length === 1;
    audio.select(!second);
    if (!second) return;
    if (next.lock === 'mismatch') audio.blocked();
    else audio.match();
  };

  const { columns, rows } = MEMORY_LAYOUTS[difficulty];
  const cardW = Math.floor((width - 2 * SIDE - GAP * (columns - 1)) / columns);
  const cardH = Math.round(cardW * CARD_RATIO);

  return (
    <PuzzleFrame prefix="memory" title={t('pz_memory')} session={session} info={t('pzInfoMem', { n: game.attempts })} infoTestID="memory-attempts" hintsUsed={game.hintsUsed} onHint={hint} note={note}>
      <ScrollView contentContainerStyle={styles.grid}>
        {Array.from({ length: rows }, (_, row) => (
          <View key={row} style={styles.row}>
            {Array.from({ length: columns }, (_, col) => {
              const i = row * columns + col;
              const up = isFaceUp(game, i);
              const done = game.matched[i];
              return (
                <Cardboard
                  key={i}
                  width={cardW}
                  height={cardH}
                  radius={CARD_RADIUS}
                  shadow={done ? 0 : CARD_SHADOW}
                  from={up ? undefined : BACK_FROM}
                  to={up ? undefined : BACK_TO}
                  style={done ? styles.cardDone : null}
                >
                  <Pressable
                    onPress={() => flip(i)}
                    disabled={phase !== 'playing'}
                    style={[styles.card, { width: cardW, height: cardH }]}
                    accessibilityRole="button"
                    accessibilityLabel={t('pzCard', { n: i + 1 })}
                    accessibilityState={{ selected: up }}
                    testID={`memory-card-${i}`}
                  >
                    {up ? <MiniTile slot={game.cards[i]} svgs={svgs ?? []} palette={palette} width={cardW - 2 * FACE_PAD} height={cardH - 2 * FACE_PAD} flat /> : <Text fixed style={styles.cardBack}>?</Text>}
                  </Pressable>
                </Cardboard>
              );
            })}
          </View>
        ))}
      </ScrollView>
    </PuzzleFrame>
  );
}

const styles = StyleSheet.create({
  grid: { gap: GAP, paddingBottom: 16 },
  row: { flexDirection: 'row', gap: GAP, justifyContent: 'center' },
  // `borderWidth` esplicito con `overflow: 'hidden'` (`docs/rendering.md`); il fondo è il cartone dietro
  card: { borderRadius: CARD_RADIUS, borderWidth: 0, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  cardDone: { opacity: DONE_OPACITY },
  cardBack: { fontFamily: fontFamilies.title, fontSize: MARK_SIZE, color: '#ffffff', opacity: MARK_OPACITY },
});
