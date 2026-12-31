import { StyleSheet, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { campaignIslandsForProgress } from '../../infrastructure/content/campaignLevels';
import { useTranslation } from '../../infrastructure/i18n';
import { AlbumScreen } from '../../ui/AlbumScreen';
import { useSaves } from '../../ui/SaveProvider';
import { TabScreen } from '../../ui/TabScreen';

/** Scheda Album della barra in basso: le carte guadagnate giocando e coi regali delle isole. */
export default function AlbumRoute() {
  const { home } = useSaves();
  const { t } = useTranslation();
  if (!home.progress.ok) {
    return (
      <TabScreen>
        <View style={styles.missing}>
          <Text style={styles.missingText}>{t('progressReadErrorTitle')}</Text>
        </View>
      </TabScreen>
    );
  }
  return (
    <TabScreen>
      <AlbumScreen progress={home.progress.value} islands={campaignIslandsForProgress(home.progress.value)} />
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff' },
  missingText: { fontSize: 16, color: '#111111' },
});
