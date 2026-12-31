import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Text } from '../ui/AppText';
import { PUZZLE_DIFFICULTIES, type PuzzleDifficulty } from '../domain/puzzles';
import { useTranslation } from '../infrastructure/i18n';
import { DifferencesScreen } from '../ui/DifferencesScreen';
import { DotsScreen } from '../ui/DotsScreen';
import { JarsScreen } from '../ui/JarsScreen';
import { LinksScreen } from '../ui/LinksScreen';
import { MazeScreen } from '../ui/MazeScreen';
import { MemoryScreen } from '../ui/MemoryScreen';
import { MissingScreen } from '../ui/MissingScreen';
import { useSaves } from '../ui/SaveProvider';
import { SlidingScreen } from '../ui/SlidingScreen';
import { SudokuScreen } from '../ui/SudokuScreen';
import { WordSearchScreen } from '../ui/WordSearchScreen';

/** Le schermate dei rompicapi, per `id`. */
const screens = new Map<string, typeof MemoryScreen>([
  ['memory', MemoryScreen],
  ['missingPiece', MissingScreen],
  ['sudoku', SudokuScreen],
  ['sliding', SlidingScreen],
  ['maze', MazeScreen],
  ['differences', DifferencesScreen],
  ['jars', JarsScreen],
  ['links', LinksScreen],
  ['wordSearch', WordSearchScreen],
  ['dots', DotsScreen],
]);

/**
 * Rotta di un rompicapo: `/puzzle?id=<memory|missingPiece|sudoku|sliding|maze|differences|jars|links|wordSearch|dots>&difficulty=<easy|medium|hard>`.
 */
export default function Puzzle() {
  const params = useLocalSearchParams<{ id?: string; difficulty?: string }>();
  const router = useRouter();
  const { store, home, setProgress } = useSaves();
  const { t } = useTranslation();
  const exit = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const difficulty = PUZZLE_DIFFICULTIES.find((d): d is PuzzleDifficulty => d === params.difficulty);
  const Screen = screens.get(params.id ?? '');
  if (!Screen || !difficulty || !home.progress.ok) {
    return (
      <View style={styles.missing}>
        <Text style={styles.missingText}>{t(home.progress.ok ? 'levelNotFound' : 'progressReadErrorTitle')}</Text>
      </View>
    );
  }
  return <Screen difficulty={difficulty} store={store} progress={home.progress.value} onProgress={setProgress} onExit={exit} />;
}

const styles = StyleSheet.create({
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff' },
  missingText: { fontSize: 16, color: '#111111' },
});
