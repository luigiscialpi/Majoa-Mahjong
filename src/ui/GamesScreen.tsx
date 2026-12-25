import { useMemo } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Progress } from '../domain/progress';
import { PUZZLE_COST, PUZZLE_DIFFICULTIES, PUZZLE_IDS, puzzleKey, type PuzzleDifficulty, type PuzzleId } from '../domain/puzzles';
import { getSoundService } from '../infrastructure/audio/soundService';
import { useTranslation } from '../infrastructure/i18n';
import { FeltBackground } from './FeltBackground';
import { MAP_ASSETS, MAP_SEA_COLOR } from './islandArt';
import { PuzzleEmblem } from './PuzzleEmblem';
import { useTabBarPadding } from './TabScreen';
import { colors } from './theme/colors';
import { fontFamilies } from './theme/typography';
import { createPuzzleAudio } from './usePuzzleAudio';
import { useTimedFlag } from './useTimedFlag';

/** Il sottotitolo sotto il titolo (`#bonus>p`: 14, `#d6e6ff`) e la riga che lo sostituisce per 2600 ms al tocco senza ✨ (`#ffb3b3`, righe 2570-2571 dell'originale). */
const SUB_COLOR = '#d6e6ff';
const BLOCKED_COLOR = '#ffb3b3';
export const BLOCKED_MESSAGE_MS = 2600;

/** Nome di ogni rompicapo nel dizionario (le chiavi dell'originale). */
const PUZZLE_NAME = {
  memory: 'pz_memory',
  missingPiece: 'pz_missing',
  sudoku: 'pz_sudoku',
  sliding: 'pz_slide',
  maze: 'pz_maze',
  differences: 'pz_diff',
  jars: 'pz_jars',
  links: 'pz_pairs',
  wordSearch: 'pz_words',
  dots: 'pz_dots',
} as const satisfies Record<PuzzleId, string>;

/** I rompicapi già giocabili, nell'ordine dell'elenco. Gli altri dicono «In arrivo». */
const PLAYABLE: readonly PuzzleId[] = ['memory', 'missingPiece', 'sudoku', 'sliding', 'maze', 'differences', 'jars', 'links', 'wordSearch'];

const DIFFICULTY_LABEL = { easy: 'dif_easy', medium: 'dif_medium', hard: 'dif_hard' } as const satisfies Record<PuzzleDifficulty, string>;

/** ★ per le stelle migliori (0 = mai vinto): sempre tre simboli, così le righe restano allineate. */
export function starsText(stars: number): string {
  return `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`;
}

export type GamesScreenProps = {
  progress: Progress;
  /** Avvia un rompicapo giocabile (`PLAYABLE`). Solo i rompicapi già pronti lo chiamano. */
  onPlay: (id: PuzzleId, difficulty: PuzzleDifficulty) => void;
};

/** Scheda Giochi: ✨ e stelle totali in testa, schede con emblema vettoriale per ogni rompicapo e difficoltà compatte. */
export function GamesScreen({ progress, onPlay }: GamesScreenProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const bottomPad = useTabBarPadding();
  // Stessa regola di `startPuzzle`: senza la ✨ per iniziare il rompicapo è grigio, e chi lo tocca non parte ma sente `blocked`.
  const canStart = progress.coins >= PUZZLE_COST;
  const audio = useMemo(() => createPuzzleAudio(getSoundService()), []);
  const [blocked, flashBlocked] = useTimedFlag(BLOCKED_MESSAGE_MS);

  const totalStars = useMemo(
    () =>
      PLAYABLE.reduce(
        (sum, id) => sum + PUZZLE_DIFFICULTIES.reduce((s, d) => s + (progress.puzzles[puzzleKey(id, d)] ?? 0), 0),
        0,
      ),
    [progress.puzzles],
  );
  const maxTotalStars = PLAYABLE.length * PUZZLE_DIFFICULTIES.length * 3;

  /** Il tocco senza ✨: `blocked` e, per 2,6 s dall'ultimo tocco, la riga rossa al posto del sottotitolo. */
  const tapWithoutCoins = () => {
    audio.blocked();
    flashBlocked();
  };

  return (
    <FeltBackground colorA={MAP_SEA_COLOR} colorB="#0b2d24" cyRatio={0.2} testID="games-bg">
      <Image source={MAP_ASSETS.seaBg} style={styles.seaBg} resizeMode="cover" />
      <View style={styles.scrim} pointerEvents="none" />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 10, paddingBottom: bottomPad }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.title} accessibilityRole="header">{t('tabGames')}</Text>
            <Text style={styles.progressText}>{`★ ${totalStars} / ${maxTotalStars}`}</Text>
          </View>
          <View style={styles.coinsBadge}>
            <Text style={styles.coins} testID="games-coins">{`✨ ${progress.coins}`}</Text>
          </View>
        </View>

        <View style={[styles.subBox, blocked ? styles.subBoxBlocked : null]}>
          <Text style={[styles.sub, blocked ? styles.subBlocked : null]} accessibilityLiveRegion="polite" testID="games-sub">
            {blocked ? t('pzNoCoins') : t('bonusSub')}
          </Text>
        </View>

        {PUZZLE_IDS.map((id) => {
          if (!PLAYABLE.includes(id)) {
            return (
              <View key={id} style={[styles.row, styles.rowOff]} testID={`games-row-${id}`}>
                <View style={styles.rowHead}>
                  <PuzzleEmblem id={id} size={42} muted />
                  <Text style={styles.nameOff}>{t(PUZZLE_NAME[id])}</Text>
                </View>
                <View style={styles.soonPill}>
                  <Image source={MAP_ASSETS.lockGold} style={styles.soonLock} resizeMode="contain" />
                  <Text style={styles.soon}>{t('puzzleSoon')}</Text>
                </View>
              </View>
            );
          }

          const gameStars = PUZZLE_DIFFICULTIES.reduce((s, d) => s + (progress.puzzles[puzzleKey(id, d)] ?? 0), 0);
          const gameComplete = gameStars === 9;

          return (
            <View key={id} style={[styles.row, gameComplete ? styles.rowComplete : null]} testID={`games-row-${id}`}>
              <View style={styles.rowTop}>
                <View style={styles.rowHead}>
                  <PuzzleEmblem id={id} size={42} />
                  <Text style={styles.name}>{t(PUZZLE_NAME[id])}</Text>
                </View>
                <View style={[styles.starPill, gameComplete ? styles.starPillComplete : null]}>
                  <Text style={[styles.starPillText, gameComplete ? styles.starPillTextComplete : null]}>{`★ ${gameStars}/9`}</Text>
                </View>
              </View>

              <View style={styles.levels}>
                {PUZZLE_DIFFICULTIES.map((difficulty) => {
                  const stars = progress.puzzles[puzzleKey(id, difficulty)] ?? 0;
                  const mastered = stars === 3;
                  return (
                    <Pressable
                      key={difficulty}
                      onPress={() => (canStart ? onPlay(id, difficulty) : tapWithoutCoins())}
                      accessibilityRole="button"
                      accessibilityState={{ disabled: !canStart }}
                      accessibilityLabel={`${t(PUZZLE_NAME[id])} ${t(DIFFICULTY_LABEL[difficulty])}`}
                      style={({ pressed }) => [
                        styles.level,
                        mastered ? styles.levelMastered : null,
                        !canStart ? styles.levelOff : null,
                        pressed && canStart ? styles.levelPressed : null,
                      ]}
                      testID={`games-${id}-${difficulty}`}
                    >
                      <Text style={styles.levelName}>{t(DIFFICULTY_LABEL[difficulty])}</Text>
                      <Text style={[styles.stars, mastered ? styles.starsMastered : null]} testID={`games-${id}-${difficulty}-stars`}>
                        {starsText(stars)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </FeltBackground>
  );
}

const styles = StyleSheet.create({
  seaBg: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none' },
  scrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(6, 26, 21, 0.58)' },
  content: { paddingHorizontal: 14, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 52, marginBottom: 2 },
  title: {
    fontFamily: fontFamilies.title,
    fontSize: 30,
    color: '#fdf5df',
    textShadowColor: 'rgba(0,0,0,0.55)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  progressText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 13,
    color: '#f5d27a',
    marginTop: -2,
  },
  coinsBadge: {
    backgroundColor: 'rgba(0,0,0,0.44)',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: 'rgba(232,180,58,0.65)',
  },
  coins: { fontFamily: fontFamilies.bodyExtraBold, fontSize: 16, color: '#fdf5df' },
  subBox: {
    backgroundColor: 'rgba(8, 30, 24, 0.62)',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: 'rgba(140, 200, 180, 0.16)',
    marginBottom: 2,
  },
  subBoxBlocked: {
    backgroundColor: 'rgba(60, 18, 18, 0.72)',
    borderColor: 'rgba(255, 130, 130, 0.4)',
  },
  sub: { fontFamily: fontFamilies.body, fontSize: 14, color: SUB_COLOR, textAlign: 'center', lineHeight: 19 },
  subBlocked: { color: BLOCKED_COLOR },
  row: {
    backgroundColor: 'rgba(10, 38, 31, 0.86)',
    borderRadius: 18,
    padding: 13,
    gap: 11,
    borderWidth: 1,
    borderColor: 'rgba(232, 180, 58, 0.24)',
  },
  rowComplete: {
    borderColor: 'rgba(246, 207, 99, 0.7)',
    backgroundColor: 'rgba(14, 48, 38, 0.9)',
  },
  rowOff: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    opacity: 0.78,
    borderColor: 'rgba(140, 200, 180, 0.16)',
  },
  rowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 11, flex: 1 },
  name: { fontFamily: fontFamilies.title, fontSize: 19, color: '#fdf5df', flexShrink: 1 },
  nameOff: { fontFamily: fontFamilies.title, fontSize: 17, color: '#cddbd6', flexShrink: 1 },
  starPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.34)',
    borderWidth: 1,
    borderColor: 'rgba(232,180,58,0.28)',
  },
  starPillComplete: {
    backgroundColor: 'rgba(232,180,58,0.2)',
    borderColor: 'rgba(246,207,99,0.65)',
  },
  starPillText: { fontFamily: fontFamilies.bodyBold, fontSize: 12, color: '#f5d27a' },
  starPillTextComplete: { color: '#ffe89c' },
  soonPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.32)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  soonLock: { width: 15, height: 21 },
  soon: { fontFamily: fontFamilies.bodyBold, fontSize: 12, color: colors.inkSoft },
  levels: { flexDirection: 'row', gap: 8 },
  level: {
    flex: 1,
    minHeight: 54,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 250, 232, 0.09)',
    borderWidth: 1,
    borderColor: 'rgba(232, 180, 58, 0.22)',
  },
  levelMastered: {
    backgroundColor: 'rgba(232, 180, 58, 0.16)',
    borderColor: 'rgba(246, 207, 99, 0.55)',
  },
  levelOff: { opacity: 0.35 },
  levelPressed: { opacity: 0.78, transform: [{ scale: 0.97 }] },
  levelName: { fontFamily: fontFamilies.bodyBold, fontSize: 13.5, color: '#f6efd9' },
  stars: { fontFamily: fontFamilies.bodyBold, fontSize: 13, color: '#e8b43a', marginTop: 2 },
  starsMastered: { color: '#ffe07a' },
});
