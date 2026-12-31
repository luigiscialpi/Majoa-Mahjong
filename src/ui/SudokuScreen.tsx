import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from './AppText';
import type { SaveStore } from '../application/saveStore';
import type { Progress } from '../domain/progress';
import { starsByErrors, type PuzzleDifficulty } from '../domain/puzzles';
import { SUDOKU_ERROR_MS, SUDOKU_WIN_DELAY_MS, canRefundSudoku, createSudoku, hintSudoku, isSudokuWon, placeValue, selectCell, type SudokuState } from '../domain/sudokuPuzzle';
import { levelPalette } from '../infrastructure/content/legacyThemes';
import { ANIMAL_DESIGNS } from '../infrastructure/content/puzzleAnimals';
import { useTranslation } from '../infrastructure/i18n';
import { Cardboard } from './Cardboard';
import { MiniTile } from './miniTiles';
import { PuzzleFrame } from './PuzzleFrame';
import { useTileSvgs } from './svgs';
import { colors } from './theme/colors';
import { fontFamilies } from './theme/typography';
import { CELL_PAD, CELL_RADIUS, ERASE_SIZE, GAP, PANEL_PAD, PANEL_RADIUS, PANEL_SHADOW, PICK_RADIUS, PICK_SHADOW, SQUARE_GAP, SUDOKU_COLORS, cellRing, sudokuLayout } from './sudokuGeometry';
import { usePuzzleHint } from './usePuzzleHint';
import { usePuzzleSession } from './usePuzzleSession';

export type SudokuScreenProps = {
  difficulty: PuzzleDifficulty;
  store: SaveStore;
  progress: Progress;
  /** Aggiorna i progressi in memoria dopo costo, rimborso o vittoria. */
  onProgress: (progress: Progress) => void;
  onExit: () => void;
  /** Seme della partita; assente: casuale. I test lo fissano. */
  seed?: number;
};

/** Sudoku degli animali: la partita con le regole di `sudokuPuzzle.ts` dentro la cornice comune dei rompicapi (`PuzzleFrame`). */
export function SudokuScreen({ difficulty, store, progress, onProgress, onExit, seed }: SudokuScreenProps) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const svgs = useTileSvgs();
  const palette = levelPalette(1);
  const [game, setGame] = useState<SudokuState>(() => createSudoku(difficulty, ANIMAL_DESIGNS, seed ?? Math.floor(Math.random() * 2 ** 31)));
  const [wrongCell, setWrongCell] = useState(-1);
  const session = usePuzzleSession({ id: 'sudoku', difficulty, store, progress, onProgress, onExit, canRefund: canRefundSudoku(game) });
  const { phase, finish, audio } = session;
  const { note, report } = usePuzzleHint(audio);
  const won = isSudokuWon(game);
  const playing = phase === 'playing' && !won;

  useEffect(() => {
    if (wrongCell < 0) return;
    const timer = setTimeout(() => setWrongCell(-1), SUDOKU_ERROR_MS);
    return () => clearTimeout(timer);
  }, [wrongCell]);

  useEffect(() => {
    if (!won || phase !== 'playing') return;
    const timer = setTimeout(() => finish(starsByErrors(game.errors), game.hintsUsed > 0), SUDOKU_WIN_DELAY_MS);
    return () => clearTimeout(timer);
  }, [won, phase, finish, game.errors, game.hintsUsed]);

  /** Una casella data non si sceglie e non suona; le altre fanno `select`. */
  const tapCell = (index: number) => {
    if (game.fixed[index]) return;
    audio.select();
    setGame(selectCell(game, index));
  };

  /** Un animale giusto fa `match`, uno sbagliato `blocked`; cancellare è silenzioso. */
  const pick = (value: number) => {
    const next = placeValue(game, value);
    if (next === game) return;
    setGame(next);
    if (next.errors > game.errors) {
      setWrongCell(game.selected);
      audio.blocked();
    } else if (value >= 0) audio.match();
  };

  const hint = () => {
    const next = hintSudoku(game);
    if (next) setGame(next);
    report(next ? t('aidSudoku') : null, game.hintsUsed);
  };

  const { cellW, cellH, pickW, pickH, panelW, panelH } = sudokuLayout(width);

  return (
    <PuzzleFrame prefix="sudoku" title={t('pz_sudoku')} session={session} info={t('pzInfoSud', { n: game.errors })} infoTestID="sudoku-errors" hintsUsed={game.hintsUsed} onHint={hint} note={note}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.tip}>{t('pzTapCell')}</Text>
        <Cardboard width={panelW} height={panelH} radius={PANEL_RADIUS} shadow={PANEL_SHADOW} from={SUDOKU_COLORS.panel} to={SUDOKU_COLORS.panel}>
          <View style={styles.grid}>
            {Array.from({ length: 4 }, (_, row) => (
              <View key={row} style={[styles.row, row === 1 ? styles.squareBelow : null]}>
                {Array.from({ length: 4 }, (_, col) => {
                  const i = row * 4 + col;
                  const value = game.grid[i];
                  const wrong = wrongCell === i;
                  const ring = cellRing(game.selected === i, wrong);
                  return (
                    <Pressable
                      key={i}
                      onPress={() => tapCell(i)}
                      disabled={!playing}
                      style={[styles.cell, { width: cellW, height: cellH, backgroundColor: game.fixed[i] ? SUDOKU_COLORS.fixed : SUDOKU_COLORS.cell }, col === 1 ? styles.squareRight : null]}
                      accessibilityRole="button"
                      accessibilityLabel={t('pzCell', { n: i + 1 })}
                      accessibilityState={{ selected: game.selected === i }}
                      accessibilityValue={wrong ? { text: t('pzWrong') } : undefined}
                      testID={`sudoku-cell-${i}`}
                    >
                      {value >= 0 ? <MiniTile slot={game.symbols[value]} svgs={svgs ?? []} palette={palette} width={cellW - 2 * CELL_PAD} height={cellH - 2 * CELL_PAD} flat /> : null}
                      {/* L'anello è dentro la casella e non la restringe, come il `box-shadow: inset` dell'originale */}
                      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.ring, { borderWidth: ring.width, borderColor: ring.color }]} testID={`sudoku-ring-${i}`} />
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        </Cardboard>
        <View style={styles.picks}>
          {game.symbols.map((design, v) => (
            <Cardboard key={v} width={pickW} height={pickH} radius={PICK_RADIUS} shadow={PICK_SHADOW}>
              <Pressable onPress={() => pick(v)} disabled={!playing} style={[styles.pick, { width: pickW, height: pickH }]} accessibilityRole="button" accessibilityLabel={t('pzAnimal', { n: v + 1 })} testID={`sudoku-pick-${v}`}>
                <MiniTile slot={design} svgs={svgs ?? []} palette={palette} width={pickW - 2 * CELL_PAD} height={pickH - 2 * CELL_PAD} flat />
              </Pressable>
            </Cardboard>
          ))}
          <Cardboard width={pickW} height={pickH} radius={PICK_RADIUS} shadow={PICK_SHADOW}>
            <Pressable onPress={() => pick(-1)} disabled={!playing} style={[styles.pick, { width: pickW, height: pickH }]} accessibilityRole="button" accessibilityLabel={t('pzErase')} testID="sudoku-erase">
              <Text fixed style={styles.eraseText}>⌫</Text>
            </Pressable>
          </Cardboard>
        </View>
      </ScrollView>
    </PuzzleFrame>
  );
}

const styles = StyleSheet.create({
  content: { alignItems: 'center', gap: 16, paddingBottom: 16 },
  tip: { fontFamily: fontFamilies.body, fontSize: 14, color: colors.inkSoft, textAlign: 'center' },
  grid: { padding: PANEL_PAD, gap: GAP },
  row: { flexDirection: 'row', gap: GAP },
  squareBelow: { marginBottom: SQUARE_GAP },
  squareRight: { marginRight: SQUARE_GAP },
  // `borderWidth` esplicito con `overflow: 'hidden'` (`docs/rendering.md`); l'anello è una vista a parte, sopra il disegno
  cell: { borderRadius: CELL_RADIUS, borderWidth: 0, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  ring: { borderRadius: CELL_RADIUS },
  pick: { borderRadius: PICK_RADIUS, borderWidth: 0, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  picks: { flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' },
  eraseText: { fontSize: ERASE_SIZE, color: SUDOKU_COLORS.erase },
});
