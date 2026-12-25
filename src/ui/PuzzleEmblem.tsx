import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import type { PuzzleId } from '../domain/puzzles';

/** Colori del medaglione di ciascun rompicapo (armonia smeraldo/oro della mappa). */
export const PUZZLE_ACCENTS: Readonly<Record<PuzzleId, { bg: string; border: string; fg: string }>> = {
  memory: { bg: '#2e2a5c', border: '#8f84e8', fg: '#e9e5ff' },
  missingPiece: { bg: '#5a3a18', border: '#e8a848', fg: '#fff1d6' },
  sudoku: { bg: '#164549', border: '#4cc0c8', fg: '#dcfbff' },
  sliding: { bg: '#562f26', border: '#e08266', fg: '#ffe7e0' },
  maze: { bg: '#1c4730', border: '#5ec985', fg: '#defce8' },
  differences: { bg: '#57243b', border: '#e675a6', fg: '#ffe3ef' },
  jars: { bg: '#1b3e5c', border: '#66b2eb', fg: '#e0f1ff' },
  links: { bg: '#42265a', border: '#b882e8', fg: '#f3e5ff' },
  wordSearch: { bg: '#1e463a', border: '#6ed4aa', fg: '#e0fff2' },
  dots: { bg: '#383240', border: '#9c92a8', fg: '#d6d0de' },
};

/** Emblemi PNG pre-generati con `node tools/generate-ui-icons.js` (zero rasterizzazione Skia a runtime). */
const EMBLEM_IMAGES: Readonly<Record<PuzzleId, ImageSourcePropType>> = {
  memory: require('../../assets/icons/emblem-memory.png') as ImageSourcePropType,
  missingPiece: require('../../assets/icons/emblem-missingPiece.png') as ImageSourcePropType,
  sudoku: require('../../assets/icons/emblem-sudoku.png') as ImageSourcePropType,
  sliding: require('../../assets/icons/emblem-sliding.png') as ImageSourcePropType,
  maze: require('../../assets/icons/emblem-maze.png') as ImageSourcePropType,
  differences: require('../../assets/icons/emblem-differences.png') as ImageSourcePropType,
  jars: require('../../assets/icons/emblem-jars.png') as ImageSourcePropType,
  links: require('../../assets/icons/emblem-links.png') as ImageSourcePropType,
  wordSearch: require('../../assets/icons/emblem-wordSearch.png') as ImageSourcePropType,
  dots: require('../../assets/icons/emblem-dots.png') as ImageSourcePropType,
};

/** Medaglione vettoriale pre-rasterizzato per identificare a colpo d'occhio ogni rompicapo. */
export function PuzzleEmblem({ id, size = 44, muted = false }: { id: PuzzleId; size?: number; muted?: boolean }) {
  const accent = PUZZLE_ACCENTS[id];
  const iconSize = Math.round(size * 0.56);
  return (
    <View
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.32),
          backgroundColor: accent.bg,
          borderColor: accent.border,
          opacity: muted ? 0.65 : 1,
        },
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Image source={EMBLEM_IMAGES[id]} style={{ width: iconSize, height: iconSize }} resizeMode="contain" />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
