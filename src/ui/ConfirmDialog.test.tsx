import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { DEFAULT_SETTINGS } from '../domain/settings';
import { ConfirmDialog } from './ConfirmDialog';
import { SettingsProvider } from './SettingsProvider';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

test.each([[false, 16], [true, 18.5]])('testi grandi %s: testo di %s', async (bigUi, size) => {
  await render(
    <SettingsProvider initial={{ ...DEFAULT_SETTINGS, bigUi }}>
      <ConfirmDialog title="Titolo" body="Testo" actions={[]} onDismiss={() => {}} />
    </SettingsProvider>,
  );
  expect(StyleSheet.flatten(screen.getByText('Testo').props.style).fontSize).toBe(size);
});
