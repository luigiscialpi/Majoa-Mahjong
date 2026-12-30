import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { DEFAULT_SETTINGS } from '../domain/settings';
import { useTranslation } from '../infrastructure/i18n';
import { AppLanguage, deviceLanguage } from './AppLanguage';
import { SettingsProvider } from './SettingsProvider';

function Probe() {
  const { t } = useTranslation();
  return <Text testID="word">{t('pz_dots')}</Text>;
}
const show = async (language: 'it' | 'fr' | null) => {
  await render(
    <SettingsProvider initial={{ ...DEFAULT_SETTINGS, language }}>
      <AppLanguage>
        <Probe />
      </AppLanguage>
    </SettingsProvider>,
  );
  return screen.getByTestId('word').props.children;
};

test('la lingua del dispositivo tra italiano, francese e inglese; ogni altra diventa inglese', () => {
  expect(['it-IT', 'fr', 'fr-BE', 'en-GB', 'de-DE', 'es'].map((l) => deviceLanguage(l))).toEqual(['it', 'fr', 'fr', 'en', 'en', 'en']);
});

test('la lingua salvata vale all\'avvio, qualunque sia quella del dispositivo', async () => {
  expect(await show('it')).toBe('Unisci i puntini');
});

test('senza una scelta salvata vale quella del dispositivo', async () => {
  const expected = { it: 'Unisci i puntini', fr: 'Relie les points', en: 'Connect the dots' }[deviceLanguage()];
  expect(await show(null)).toBe(expected);
});
