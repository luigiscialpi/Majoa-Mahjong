import { Pressable, StyleSheet } from 'react-native';
import { Text } from './AppText';
import { Cardboard } from './Cardboard';
import { colors } from './theme/colors';

export type FlatButtonProps = {
  width: number;
  height: number;
  radius: number;
  /** Di quanto sporge in basso l'ombra piena (`box-shadow: 0 Npx 0 var(--btn-shadow)`). */
  shadow: number;
  label: string;
  /** Grandezza del testo. */
  size: number;
  /** Il carattere del testo; senza, quello di sistema in grassetto (per i simboli delle frecce). */
  fontFamily?: string;
  onPress: () => void;
  accessibilityLabel: string;
  testID?: string;
};

/**
 * Il `button` dell'originale: avorio piatto (`--btn`) con l'ombra piena `--btn-shadow` e il testo marrone (`--btn-ink`),
 * come cartone a tinta unita. Lo usano le frecce del Labirinto e «Annulla» dei barattoli.
 */
export function FlatButton({ width, height, radius, shadow, label, size, fontFamily, onPress, accessibilityLabel, testID }: FlatButtonProps) {
  return (
    <Cardboard width={width} height={height} radius={radius} shadow={shadow} from={colors.btn} to={colors.btn} shadowColor={colors.btnShadow}>
      <Pressable
        onPress={onPress}
        style={[styles.face, { width, height, borderRadius: radius }]}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        testID={testID}
      >
        <Text style={[styles.label, fontFamily ? { fontFamily } : { fontWeight: '700' }, { fontSize: size }]}>{label}</Text>
      </Pressable>
    </Cardboard>
  );
}

const styles = StyleSheet.create({
  // `borderWidth` esplicito con `overflow: 'hidden'` (`docs/rendering.md`); il fondo è il cartone dietro
  face: { borderWidth: 0, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  label: { color: colors.btnInk },
});
