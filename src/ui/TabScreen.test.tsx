import { Text } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { render, screen } from '@testing-library/react-native';
import { DEFAULT_SETTINGS } from '../domain/settings';
import { SettingsProvider } from './SettingsProvider';
import { TAB_BAR_BASE_HEIGHT, TAB_BAR_CONTENT_GAP, TabScreen, useTabBarPadding } from './TabScreen';

const METRICS = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 24, bottom: 34, left: 0, right: 0 } };

function Insets() {
  const { top, bottom } = useSafeAreaInsets();
  const barPad = useTabBarPadding();
  return <Text testID="insets">{`${top}/${bottom}/${barPad}`}</Text>;
}

describe('TabScreen', () => {
  test('toglie il margine inferiore (lo prende la barra), lascia gli altri ed espone il padding della barra flottante', async () => {
    await render(
      <SafeAreaProvider initialMetrics={METRICS}>
        <TabScreen>
          <Insets />
        </TabScreen>
      </SafeAreaProvider>,
    );
    expect(screen.getByTestId('insets').props.children).toBe(`24/0/${TAB_BAR_BASE_HEIGHT + 34 + 1 + TAB_BAR_CONTENT_GAP}`);
  });

  test('con i testi grandi la barra è più alta di 10 dp, e il contenuto ne tiene conto', async () => {
    await render(
      <SettingsProvider initial={{ ...DEFAULT_SETTINGS, bigUi: true }}>
        <SafeAreaProvider initialMetrics={METRICS}>
          <TabScreen>
            <Insets />
          </TabScreen>
        </SafeAreaProvider>
      </SettingsProvider>,
    );
    expect(screen.getByTestId('insets').props.children).toBe(`24/0/${TAB_BAR_BASE_HEIGHT + 10 + 34 + 1 + TAB_BAR_CONTENT_GAP}`);
  });

  test('fuori da TabScreen il margine inferiore c\'è', async () => {
    await render(
      <SafeAreaProvider initialMetrics={METRICS}>
        <Insets />
      </SafeAreaProvider>,
    );
    expect(screen.getByTestId('insets').props.children).toBe(`24/34/${TAB_BAR_CONTENT_GAP}`);
  });
});
