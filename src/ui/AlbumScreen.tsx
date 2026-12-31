import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from './AppText';
import { ALBUM_CARDS, ALBUM_IDS, ownedCards, type AlbumId } from '../domain/album';
import type { IslandInfo, Progress } from '../domain/progress';
import { levelPalette } from '../infrastructure/content/legacyThemes';
import { useTranslation } from '../infrastructure/i18n';
import { ALBUM_CARD_RADIUS, ALBUM_CARD_SHADOW, ALBUM_PAD_BOTTOM, ALBUM_PAD_SIDE, ALBUM_PAD_TOP, LOCKED_FROM, LOCKED_TO, UNKNOWN_COLOR, albumArtBox } from './albumCardStyle';
import { ALBUM_NAME, albumSections } from './albumView';
import { Cardboard } from './Cardboard';
import { FeltBackground } from './FeltBackground';
import { CardFace } from './CardFace';
import { useTabBarPadding } from './TabScreen';
import { useTileSvgs } from './svgs';
import { colors } from './theme/colors';
import { fontFamilies } from './theme/typography';

const COLUMNS = 4;
const GAP = 8;
const SIDE = 16;
/** Rapporto altezza/larghezza della carta: quello della faccia della miniatura (54/42). */
const CARD_RATIO = 54 / 42;

export type AlbumScreenProps = {
  progress: Progress;
  /** Le isole della campagna: servono a contare le carte guadagnate giocando (`ownedCards`). */
  islands: readonly IslandInfo[];
};

/** Album da collezionare: sei album (Animali e le cinque isole di tema), le carte ottenute col loro disegno e le altre come sagome «???». */
export function AlbumScreen({ progress, islands }: AlbumScreenProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const bottomPad = useTabBarPadding();
  const { width } = useWindowDimensions();
  const svgs = useTileSvgs();
  const palette = levelPalette(1);
  const [album, setAlbum] = useState<AlbumId>('animals');
  const owned = useMemo((): Record<AlbumId, ReadonlySet<string>> => {
    const of = (id: AlbumId) => new Set(ownedCards(id, progress, islands));
    return { animals: of('animals'), sweets: of('sweets'), art: of('art'), science: of('science'), sea: of('sea'), flowers: of('flowers') };
  }, [progress, islands]);

  const cardW = Math.floor((width - 2 * SIDE - GAP * (COLUMNS - 1)) / COLUMNS);
  const cardH = Math.round(cardW * CARD_RATIO);
  const total = ALBUM_IDS.reduce((sum, id) => sum + owned[id].size, 0);
  const totalCards = ALBUM_IDS.reduce((sum, id) => sum + ALBUM_CARDS[id].length, 0);
  const complete = owned[album].size === ALBUM_CARDS[album].length;

  return (
    <FeltBackground testID="album-bg">
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 8, paddingBottom: bottomPad }]}>
        <View style={styles.header}>
          <Text style={styles.title} accessibilityRole="header">{t('albBtn')}</Text>
          <Text style={styles.total} testID="album-total">{t('albSub', { a: total, b: totalCards })}</Text>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
          {ALBUM_IDS.map((id) => (
            <Pressable key={id} onPress={() => setAlbum(id)} accessibilityRole="button" accessibilityState={{ selected: album === id }} style={[styles.tab, album === id ? styles.tabOn : null]} testID={`album-tab-${id}`}>
              <Text style={styles.tabName}>{t(ALBUM_NAME[id])}</Text>
              <Text style={styles.tabCount} testID={`album-tab-${id}-count`}>{`${owned[id].size}/${ALBUM_CARDS[id].length}`}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <Text style={styles.sub} testID="album-count">{t('albSub', { a: owned[album].size, b: ALBUM_CARDS[album].length })}</Text>
        {complete ? <Text style={styles.done} testID="album-done">{t('albDone')}</Text> : null}

        {albumSections(album).map((section) => (
          <View key={section.title ?? 'all'} style={styles.section}>
            {section.title ? <Text style={styles.sectionTitle}>{t(section.title)}</Text> : null}
            <View style={styles.grid}>
              {section.cards.map((id, i) => {
                const has = owned[album].has(id);
                const label = t('pzCard', { n: i + 1 });
                const art = albumArtBox(cardW, cardH);
                return (
                  <Cardboard key={id} width={cardW} height={cardH} radius={ALBUM_CARD_RADIUS} shadow={ALBUM_CARD_SHADOW} from={has ? undefined : LOCKED_FROM} to={has ? undefined : LOCKED_TO}>
                    <View
                      style={[styles.card, { width: cardW, height: cardH, paddingTop: ALBUM_PAD_TOP, paddingHorizontal: ALBUM_PAD_SIDE, paddingBottom: ALBUM_PAD_BOTTOM }]}
                      accessible
                      accessibilityLabel={has ? label : `${label}: ???`}
                      testID={`album-card-${id}`}
                    >
                      {has ? <CardFace cardId={id} svgs={svgs} palette={palette} width={art.width} height={art.height} mascotTestID={`album-mascot-${id}`} /> : null}
                      {has ? null : <Text style={styles.unknown}>???</Text>}
                    </View>
                  </Cardboard>
                );
              })}
            </View>
          </View>
        ))}
      </ScrollView>
    </FeltBackground>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: SIDE, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
  title: { fontFamily: fontFamilies.title, fontSize: 26, color: colors.ink },
  total: { fontFamily: fontFamilies.bodyBold, fontSize: 15, color: colors.inkSoft },
  tabs: { gap: 8 },
  tab: { borderRadius: 12, paddingVertical: 8, paddingHorizontal: 14, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.12)' },
  tabOn: { backgroundColor: colors.panel, borderWidth: 2, borderColor: colors.accent },
  tabName: { fontFamily: fontFamilies.bodyBold, fontSize: 14, color: colors.ink },
  tabCount: { fontFamily: fontFamilies.body, fontSize: 12, color: colors.inkSoft },
  sub: { fontFamily: fontFamilies.bodyBold, fontSize: 15, color: colors.ink },
  done: { fontFamily: fontFamilies.body, fontSize: 14, color: colors.accent },
  section: { gap: 8 },
  sectionTitle: { fontFamily: fontFamilies.title, fontSize: 18, color: colors.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  // `borderWidth` esplicito con `overflow: 'hidden'`: su Android Fabric, senza, i figli vengono ritagliati (`docs/rendering.md`); il fondo è il cartone dietro
  card: { borderRadius: ALBUM_CARD_RADIUS, borderWidth: 0, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  unknown: { fontFamily: fontFamilies.title, fontSize: 18, color: UNKNOWN_COLOR },
});
