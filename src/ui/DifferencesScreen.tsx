import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from './AppText';
import type { SaveStore } from '../application/saveStore';
import {
  DIFFERENCES_ERROR_MS,
  DIFFERENCES_HINT_MS,
  DIFFERENCES_WIN_DELAY_MS,
  SMALL_SCALE,
  canRefundDifferences,
  createDifferences,
  differenceAt,
  differencesStars,
  hintDifference,
  isDifferencesWon,
  tapDifference,
  type DifferencesState,
} from '../domain/differencesPuzzle';
import type { Progress } from '../domain/progress';
import type { PuzzleDifficulty } from '../domain/puzzles';
import { levelPalette } from '../infrastructure/content/legacyThemes';
import { ANIMAL_DESIGNS } from '../infrastructure/content/puzzleAnimals';
import { useTranslation } from '../infrastructure/i18n';
import { Cardboard } from './Cardboard';
import { BADGE, CELL, GRID_GAP, HUE_MATRIX, NOTE, RING, differencesCellHeight, differencesCellWidth, differencesInner } from './differencesGeometry';
import { MiniTile } from './miniTiles';
import { PuzzleFrame } from './PuzzleFrame';
import { BODY_GAP, HINT_RING } from './puzzleLayout';
import { ShakeView } from './ShakeView';
import { useTileSvgs } from './svgs';
import { fontFamilies } from './theme/typography';
import { usePuzzleHint } from './usePuzzleHint';
import { usePuzzleSession } from './usePuzzleSession';

export type DifferencesScreenProps = {
  difficulty: PuzzleDifficulty;
  store: SaveStore;
  progress: Progress;
  /** Aggiorna i progressi in memoria dopo costo, rimborso o vittoria. */
  onProgress: (progress: Progress) => void;
  onExit: () => void;
  /** Seme della partita; assente: casuale. I test lo fissano. */
  seed?: number;
};

/** Trova le differenze: la partita con le regole di `differencesPuzzle.ts` dentro la cornice comune dei rompicapi (`PuzzleFrame`). */
export function DifferencesScreen({ difficulty, store, progress, onProgress, onExit, seed }: DifferencesScreenProps) {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const svgs = useTileSvgs();
  const palette = levelPalette(1);
  const [game, setGame] = useState<DifferencesState>(() => createDifferences(difficulty, ANIMAL_DESIGNS, seed ?? Math.floor(Math.random() * 2 ** 31)));
  /** Gli animali sbagliati che lampeggiano in rosso, ognuno per conto suo (`.dcell.bad`). */
  const [wrong, setWrong] = useState<readonly number[]>([]);
  /** Quante volte ogni animale è stato sbagliato: a ogni aumento scuote. */
  const [shakes, setShakes] = useState<readonly number[]>([]);
  /** La casella che l'aiuto fa lampeggiare: un oggetto nuovo a ogni aiuto, così il tempo riparte se lo si chiede ancora. */
  const [hinted, setHinted] = useState<{ cell: number } | null>(null);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const session = usePuzzleSession({ id: 'differences', difficulty, store, progress, onProgress, onExit, canRefund: canRefundDifferences(game) });
  const { phase, finish, audio } = session;
  const { note, report } = usePuzzleHint(audio);
  const won = isDifferencesWon(game);
  const playing = phase === 'playing' && !won;

  useEffect(() => {
    const all = timers.current;
    return () => all.forEach((timer) => clearTimeout(timer));
  }, []);

  useEffect(() => {
    if (!hinted) return;
    const timer = setTimeout(() => setHinted(null), DIFFERENCES_HINT_MS);
    return () => clearTimeout(timer);
  }, [hinted]);

  useEffect(() => {
    if (!won || phase !== 'playing') return;
    const timer = setTimeout(() => finish(differencesStars(game), game.hintsUsed > 0), DIFFERENCES_WIN_DELAY_MS);
    return () => clearTimeout(timer);
  }, [won, phase, finish, game]);

  /** Un animale diverso fa `match`; uno uguale `blocked`, diventa rosso per un momento e scuote. */
  const tap = (cell: number) => {
    const next = tapDifference(game, cell);
    if (next === game) return;
    setGame(next);
    if (next.found.length > game.found.length) {
      audio.match();
      return;
    }
    audio.blocked();
    const all = timers.current;
    const earlier = all.get(cell);
    if (earlier) clearTimeout(earlier);
    setWrong((cells) => (cells.includes(cell) ? cells : [...cells, cell]));
    all.set(
      cell,
      setTimeout(() => {
        all.delete(cell);
        setWrong((cells) => cells.filter((c) => c !== cell));
      }, DIFFERENCES_ERROR_MS),
    );
    setShakes((previous) => Object.assign([...previous], { [cell]: (previous[cell] ?? 0) + 1 }));
  };

  const hint = () => {
    const result = hintDifference(game);
    if (result) {
      setGame(result.state);
      setHinted({ cell: result.cell });
    }
    report(result ? t('aidDiff') : null, game.hintsUsed);
  };

  const cellW = differencesCellWidth(game.columns, game.rows, width, height);
  const cellH = differencesCellHeight(cellW);
  const inner = differencesInner(cellW);
  const gridW = game.columns * cellW + (game.columns - 1) * GRID_GAP;
  const marks = Array.from({ length: game.base.length }, (_, k) => k);

  /** Il disegno di una casella: l'animale (o il suo cambiamento) e l'oggetto in più. `modified` è la seconda griglia. */
  const drawing = (k: number, modified: boolean) => {
    const difference = modified ? differenceAt(game, k) : undefined;
    const design = difference?.kind === 'swap' ? difference.design : game.base[k];
    return (
      <>
        <View style={[{ width: inner.width, height: inner.height }, difference?.kind === 'small' ? { transform: [{ scale: SMALL_SCALE }] } : null]} testID={modified ? `differences-scale-${k}` : undefined}>
          {difference?.kind === 'gone' ? null : (
            <MiniTile
              slot={design}
              svgs={svgs ?? []}
              palette={palette}
              width={inner.width}
              height={inner.height}
              flat
              colorMatrix={difference?.kind === 'hue' ? HUE_MATRIX : undefined}
              testID={`differences-${modified ? 'animal' : 'ref'}-${k}`}
            />
          )}
        </View>
        {difference?.kind === 'badge' ? (
          <Text fixed style={styles.badge} testID={`differences-badge-${k}`}>
            {difference.badge}
          </Text>
        ) : null}
      </>
    );
  };

  return (
    <PuzzleFrame prefix="differences" title={t('pz_diff')} session={session} info={t('pzInfoDiff', { a: game.found.length, b: game.differences.length })} infoTestID="differences-found" hintsUsed={game.hintsUsed} onHint={hint} note={note}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.note, { color: NOTE.caption }]}>{t('pzTapDiff')}</Text>
        <View style={[styles.grid, { width: gridW }]}>
          {marks.map((k) => (
            <Cardboard key={k} width={cellW} height={cellH} radius={CELL.radius} shadow={CELL.shadow}>
              <View style={[styles.face, { width: cellW, height: cellH }]}>{drawing(k, false)}</View>
            </Cardboard>
          ))}
        </View>
        <Text style={[styles.note, { color: NOTE.separator }]}>{NOTE.separatorGlyph}</Text>
        <View style={[styles.grid, { width: gridW }]}>
          {marks.map((k) => {
            const found = game.found.includes(k);
            const bad = wrong.includes(k);
            return (
              <ShakeView key={k} shakeKey={shakes[k] ?? 0}>
                <Cardboard width={cellW} height={cellH} radius={CELL.radius} shadow={CELL.shadow}>
                  <Pressable
                    onPress={() => tap(k)}
                    disabled={!playing}
                    style={[styles.face, { width: cellW, height: cellH }]}
                    accessibilityRole="button"
                    accessibilityLabel={t('pzCell', { n: k + 1 })}
                    accessibilityState={{ selected: found }}
                    accessibilityValue={bad ? { text: t('pzWrong') } : undefined}
                    testID={`differences-cell-${k}`}
                  >
                    {/* L'anello è dentro la casella e sotto il disegno, come il `box-shadow: inset` dell'originale */}
                    {found || bad ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.ring, { borderColor: bad ? RING.bad : RING.ok }]} testID={`differences-ring-${k}`} /> : null}
                    {drawing(k, true)}
                    {hinted?.cell === k ? <View pointerEvents="none" style={styles.hint} testID={`differences-hint-${k}`} /> : null}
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
  content: { alignItems: 'center', gap: BODY_GAP, paddingBottom: 16 },
  note: { fontFamily: fontFamilies.body, fontSize: NOTE.size, lineHeight: NOTE.size * NOTE.lineHeight, textAlign: 'center', marginHorizontal: 2, marginTop: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GRID_GAP },
  // `borderWidth` esplicito con `overflow: 'hidden'` (`docs/rendering.md`)
  face: { padding: CELL.pad, borderRadius: CELL.radius, borderWidth: 0, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  ring: { borderRadius: CELL.radius, borderWidth: RING.width },
  badge: { position: 'absolute', right: BADGE.right, top: BADGE.top, fontSize: BADGE.size, lineHeight: BADGE.size },
  // `.hintA`: `outline-offset: -2px`, quindi a `HINT_RING.inset` dal bordo esterno; il raggio segue la casella
  hint: { position: 'absolute', top: HINT_RING.inset, left: HINT_RING.inset, right: HINT_RING.inset, bottom: HINT_RING.inset, borderRadius: CELL.radius - HINT_RING.inset, borderWidth: HINT_RING.width, borderColor: HINT_RING.color },
});
