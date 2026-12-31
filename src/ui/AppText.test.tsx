import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { DEFAULT_SETTINGS } from '../domain/settings';
import { read, sources } from './__fixtures__/sources';
import { bigFontSize, Text } from './AppText';
import { Button } from './Button';
import { SettingsProvider } from './SettingsProvider';

const shown = () => StyleSheet.flatten(screen.getByText('prova').props.style);

test('la scala: +3 fino a 19, +2 fino a 31, poi invariato', () => {
  expect([11, 19, 20, 30, 32, 72].map(bigFontSize)).toEqual([14, 22, 22, 32, 32, 72]);
});

test.each([
  ['spento', false, false, 16, 20],
  ['acceso', true, false, 19, 24],
  ['acceso ma testo fisso', true, true, 16, 20],
])('«Testi più grandi» %s', async (_name, bigUi, fixed, fontSize, lineHeight) => {
  await render(
    <SettingsProvider initial={{ ...DEFAULT_SETTINGS, bigUi }}>
      <Text fixed={fixed} style={{ fontSize: 16, lineHeight: 20 }}>
        prova
      </Text>
    </SettingsProvider>,
  );
  expect(shown()).toMatchObject({ fontSize, lineHeight });
});

test.each([[false, 48], [true, 56]])('«Testi e pulsanti più grandi» %s: pulsante alto almeno %i dp', async (bigUi, minHeight) => {
  await render(
    <SettingsProvider initial={{ ...DEFAULT_SETTINGS, bigUi }}>
      <Button label="Vai" onPress={() => {}} testID="vai" />
    </SettingsProvider>,
  );
  expect(StyleSheet.flatten(screen.getByTestId('vai').props.style).minHeight).toBe(minHeight);
});

test('nessuna schermata importa il `Text` di React Native: passerebbe senza ingrandirsi', () => {
  // `tile` è il disegno delle tessere, `AppIcon` un segno dentro un cerchio di misura data
  const allowed = ['AppText.tsx', 'tile.tsx', 'AppIcon.tsx'];
  const offenders = [...sources('src/ui'), ...sources('src/app')]
    .filter((f) => f.endsWith('.tsx') && !allowed.some((name) => f.endsWith(name)))
    .filter((f) => /import\s*\{[^}]*\bText\b[^}]*\}\s*from 'react-native'/.test(read(f)));
  expect(offenders).toEqual([]);
});
