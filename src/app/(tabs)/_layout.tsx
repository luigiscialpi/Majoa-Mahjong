import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from '../../infrastructure/i18n';
import { AppIcon, type AppIconName } from '../../ui/AppIcon';
import { useBigUi } from '../../ui/SettingsProvider';
import { useTabBarHeight } from '../../ui/TabScreen';
import { colors } from '../../ui/theme/colors';
import { fontFamilies } from '../../ui/theme/typography';

const TAB_BAR_BG = '#0d2a25';
const TAB_ACTIVE = '#f6cf63';
const TAB_INACTIVE = '#8da8a0';

function tabIcon(name: AppIconName, size: number) {
  return ({ focused }: { focused: boolean }) => (
    <AppIcon name={name} size={size} color={focused ? TAB_ACTIVE : TAB_INACTIVE} glow={focused} />
  );
}

/** Barra di navigazione in basso arrotondata: Mappa, Giochi, Album e Impostazioni. La partita (`play`) e il rompicapo (`puzzle`) stanno fuori dalla barra, a tutto schermo. */
export default function TabsLayout() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const padBottom = Math.max(8, insets.bottom);
  const big = useBigUi();
  const barHeight = useTabBarHeight();
  const iconSize = big ? 30 : 26;
  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        lazy: false,
        animation: 'fade',
        transitionSpec: {
          animation: 'timing',
          // Mantiene la stessa curva di default di Animated.timing, riducendo solo la durata (default 500 ms).
          config: { duration: 220 },
        },
        tabBarActiveTintColor: TAB_ACTIVE,
        tabBarInactiveTintColor: TAB_INACTIVE,
        tabBarLabelStyle: { fontFamily: fontFamilies.bodyBold, fontSize: big ? 14 : 12, marginTop: 2 },
        // Con i testi grandi niente margine laterale: «Impostazioni» a 14 pt su 360 dp sta in 89 dp, non in 79
        tabBarItemStyle: { paddingTop: 4, ...(big ? { paddingHorizontal: 0 } : null) },
        tabBarStyle: {
          position: 'absolute',
          start: -1,
          end: -1,
          bottom: -1,
          height: barHeight + padBottom + 1,
          paddingTop: 6,
          paddingBottom: padBottom + 1,
          paddingHorizontal: 1,
          backgroundColor: TAB_BAR_BG,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          borderTopWidth: 1,
          borderTopColor: 'rgba(140, 200, 180, 0.18)',
          elevation: 12,
        },
        sceneStyle: { backgroundColor: colors.feltB },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabMap'), tabBarButtonTestID: 'tab-map', tabBarIcon: tabIcon('tab-map', iconSize) }} />
      <Tabs.Screen name="games" options={{ title: t('tabGames'), tabBarButtonTestID: 'tab-games', tabBarIcon: tabIcon('tab-games', iconSize) }} />
      <Tabs.Screen name="album" options={{ title: t('albBtn'), tabBarButtonTestID: 'tab-album', tabBarIcon: tabIcon('tab-album', iconSize) }} />
      <Tabs.Screen name="settings" options={{ title: t('tabSettings'), tabBarButtonTestID: 'tab-settings', tabBarIcon: tabIcon('tab-settings', iconSize) }} />
    </Tabs>
  );
}
