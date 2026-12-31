import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../ui/AppText';
import { GameScreen } from '../ui/GameScreen';
import { parsePlayParams } from '../ui/playParams';
import { useSaves } from '../ui/SaveProvider';
import { useSettings } from '../ui/SettingsProvider';
import { useTranslation } from '../infrastructure/i18n';
import { campaignIslandsForProgress } from '../infrastructure/content/campaignLevels';
import { legacyIslands } from '../infrastructure/content/legacyIslands';

/**
 * Rotta di una partita: `/play?level=<id interno>&profile=<easy|normal|medium|hard|expert|master>` per una partita nuova,
 * `/play?resume=1` per riprendere quella salvata (livello e profilo vengono dal salvataggio).
 */
export default function Play() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ level?: string; profile?: string; resume?: string }>();
  const router = useRouter();
  const { store, home, setProgress } = useSaves();
  const { t } = useTranslation();
  const { settings } = useSettings();
  // La partita coperta da un'altra schermata (le Impostazioni) ferma il tempo e si salva
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  const islands = home.progress.ok ? campaignIslandsForProgress(home.progress.value) : legacyIslands;
  const exit = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const resuming = params.resume === '1' && home.resume.kind === 'ready' ? home.resume : null;
  const { level, profile } = resuming ? parsePlayParams(String(resuming.info.levelId), resuming.info.profile) : parsePlayParams(params.level, params.profile);
  if (!level || !home.progress.ok) {
    return (
      <View
        style={[
          styles.missing,
          {
            paddingTop: insets.top + 24,
            paddingBottom: insets.bottom + 24,
            paddingLeft: insets.left + 24,
            paddingRight: insets.right + 24,
          },
        ]}
      >
        <Text style={styles.missingText}>{t(level ? 'progressReadErrorTitle' : 'levelNotFound')}</Text>
      </View>
    );
  }
  return <GameScreen level={level} profile={profile} onExit={exit} store={store} progress={home.progress.value} onProgress={setProgress} resume={resuming?.session} islands={islands} isFocused={focused} onNext={(id) => router.replace(`/play?level=${id}&profile=${settings.defaultProfile}`)} onOpenSettings={() => router.push('/game-settings')} />;
}

const styles = StyleSheet.create({
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff' },
  missingText: { fontSize: 16, color: '#111111' },
});
