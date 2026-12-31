import { Pressable, StyleSheet } from 'react-native';
import { Text } from './AppText';
import { useBigUi } from './SettingsProvider';
import { colors } from './theme/colors';
import { fontFamilies } from './theme/typography';

export type ButtonProps = {
  label: string;
  onPress: () => void;
  /** `primary` è l'azione consigliata (chiara, in rilievo); `plain` le altre. */
  kind?: 'primary' | 'plain';
  disabled?: boolean;
  accessibilityLabel?: string;
  testID?: string;
};

/** Pulsante dei messaggi sopra la partita: almeno 48 dp di altezza, feedback alla pressione, aspetto spento se disattivato. */
export function Button({ label, onPress, kind = 'plain', disabled = false, accessibilityLabel, testID }: ButtonProps) {
  const big = useBigUi();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.button, big ? styles.big : null, kind === 'primary' ? styles.primary : styles.plain, pressed ? styles.pressed : null, disabled ? styles.disabled : null]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      testID={testID}
    >
      <Text style={[styles.text, kind === 'primary' ? styles.primaryText : null]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 48, minWidth: 96, paddingHorizontal: 22, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  big: { minHeight: 56 },
  plain: { backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.35)' },
  primary: { backgroundColor: colors.btn, borderWidth: 1, borderColor: colors.btnShadow },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.45 },
  text: { color: colors.ink, fontSize: 16, fontFamily: fontFamilies.bodyBold },
  primaryText: { color: colors.btnInk },
});
