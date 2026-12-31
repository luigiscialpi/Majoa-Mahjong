import { memo, useEffect, useState, type ReactNode } from 'react';
import {
  BackHandler,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
  type ImageSourcePropType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from './AppText';
import { Marquee } from './Marquee';
import type { Profile } from '../domain/profile';
import { islandStars, levelProgress, type IslandInfo, type Progress } from '../domain/progress';
import { campaignLevelById, campaignLevelsFor, trisLevelIds } from '../infrastructure/content/campaignLevels';
import { PROFILE_KEYS, displayLevelNumber, islandName, starsText } from './format';
import { isTrisRoomOpen, islandStatus, levelStatus } from './levelStatus';
import { opensWithSpecialLevel } from './teaser';
import { FeltBackground } from './FeltBackground';
import { TabHeader, tabHeaderStyles } from './TabHeader';
import { useTabBarPadding } from './TabScreen';
import { MAP_ASSETS, MAP_SEA_COLOR, islandArtFor } from './islandArt';
import { colors } from './theme/colors';
import { fontFamilies } from './theme/typography';
import { useTranslation } from '../infrastructure/i18n';
import { useSettings } from './SettingsProvider';
import { BG_PALETTE_COLORS } from '../infrastructure/content/appearancePalettes';
import { AppIcon } from './AppIcon';

/** Quanto resta visibile il motivo di un lucchetto. */
export const REASON_MS = 4000;
export const ISLAND_VIEW_TRANSITION_MS = 220;

const ISLAND_ART_MAX = 200;
const PATH_DOTS = 5;

type IslandRow = { island: IslandInfo; index: number; open: boolean; reason?: string; teaser: boolean };

type LevelPickerProps = {
  progress: Progress;
  islands: readonly IslandInfo[];
  onPlay: (level: number, profile: Profile) => void;
  /** Sopra la mappa: la scheda «Continua» e gli avvisi della home. */
  top?: ReactNode;
  /** Vero quando la scheda Mappa è in primo piano (per intercettare Indietro senza disturbare le altre schede). */
  isFocused?: boolean;
  /** Notifica il contenitore quando si entra o si esce dalla griglia di un'isola. */
  onIslandViewChange?: (open: boolean) => void;
};

/** Curva di Bézier quadratica: distribuisce i punti del sentiero tra il centro/bordo dell'isola sopra e quella sotto. */
function DottedPath({ fromLeft, toCenter }: { fromLeft: boolean; toCenter?: boolean }) {
  const x0 = fromLeft ? 31 : 69;
  const x1 = toCenter ? 50 : fromLeft ? 68 : 32;
  const cx = toCenter ? (fromLeft ? 41 : 59) : 50;
  const y0 = 10;
  const cy = toCenter ? 26 : 20;
  const y1 = 46;
  return (
    <View style={styles.pathContainer} pointerEvents="none">
      {Array.from({ length: PATH_DOTS }, (_, i) => {
        const t = (i + 0.5) / PATH_DOTS;
        const mt = 1 - t;
        const x = mt * mt * x0 + 2 * mt * t * cx + t * t * x1;
        const y = mt * mt * y0 + 2 * mt * t * cy + t * t * y1;
        return (
          <View key={i} style={[styles.pathGlow, { left: `${x}%`, top: y }]}>
            <View style={styles.pathDot} />
          </View>
        );
      })}
    </View>
  );
}

type DriftingCloudProps = {
  source: ImageSourcePropType;
  style: StyleProp<ViewStyle>;
  /** Opacità applicata direttamente all'immagine (evita saveLayer per frame su Android). */
  opacity?: number;
  /** Ampiezza della deriva orizzontale (dp). */
  driftX: number;
  /** Ampiezza del galleggiamento verticale (dp). */
  driftY?: number;
  /** Durata di mezza oscillazione (ms). */
  duration: number;
  /** Direzione iniziale (+1 / -1) per desincronizzare i banchi. */
  phase?: 1 | -1;
  /** Specchia orizzontalmente la nuvola per variarne il profilo. */
  flip?: boolean;
  /** Vero quando la Mappa è visibile: ferma il loop Reanimated quando si cambia scheda. */
  active?: boolean;
};

/** Nuvola pittorica animata su thread UI (statica con riduzione movimento o quando la scheda non è attiva). */
const DriftingCloud = memo(function DriftingCloud({ source, style, opacity = 1, driftX, driftY = 0, duration, phase = 1, flip = false, active = true }: DriftingCloudProps) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(phase === 1 ? -1 : 1);

  useEffect(() => {
    if (reduced) {
      cancelAnimation(progress);
      progress.value = 0;
      return;
    }
    if (!active) {
      cancelAnimation(progress);
      return;
    }
    progress.value = withRepeat(withTiming(phase === 1 ? 1 : -1, { duration, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(progress);
  }, [active, duration, phase, progress, reduced]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.value * driftX }, { translateY: progress.value * driftY }],
  }));

  return (
    <Animated.View style={[style, animatedStyle]} pointerEvents="none" renderToHardwareTextureAndroid>
      <Image source={source} style={[styles.cloudImg, { opacity }, flip ? styles.cloudFlip : null]} resizeMode="contain" />
    </Animated.View>
  );
});

/** Strato posteriore di nuvole dietro all'isola chiusa per dare profondità e diffusione sul mare. */
const CloudBack = memo(function CloudBack({ artSize, active }: { artSize: number; active: boolean }) {
  return (
    <View style={[styles.cloudLayer, { height: artSize + 24 }]} pointerEvents="none">
      <DriftingCloud
        source={MAP_ASSETS.cloudPuff}
        style={[styles.cloudPos, { width: artSize * 1.15, height: artSize * 1.15 * 0.576, left: -artSize * 0.42, top: -artSize * 0.08 }]}
        opacity={0.66}
        driftX={12}
        driftY={3}
        duration={9400}
        phase={1}
        flip
        active={active}
      />
      <DriftingCloud
        source={MAP_ASSETS.cloudWide}
        style={[styles.cloudPos, { width: artSize * 1.6, height: artSize * 1.6 * 0.364, right: -artSize * 0.48, top: artSize * 0.22 }]}
        opacity={0.64}
        driftX={16}
        driftY={2}
        duration={11200}
        phase={-1}
        active={active}
      />
      <DriftingCloud
        source={MAP_ASSETS.cloudWide}
        style={[styles.cloudPos, { width: artSize * 1.85, height: artSize * 1.85 * 0.364, left: -artSize * 0.42, bottom: -14 }]}
        opacity={0.78}
        driftX={10}
        driftY={2}
        duration={10600}
        phase={1}
        flip
        active={active}
      />
    </View>
  );
});

/** Banco di nuvole pittoriche avvolgenti davanti alle isole chiuse per evocare scoperta e mistero. */
const CloudVeil = memo(function CloudVeil({ artSize, active }: { artSize: number; active: boolean }) {
  return (
    <View style={[styles.cloudLayer, { height: artSize + 24 }]} pointerEvents="none">
      <DriftingCloud
        source={MAP_ASSETS.cloudWide}
        style={[styles.cloudPos, { width: artSize * 1.64, height: artSize * 1.64 * 0.364, left: -artSize * 0.3, bottom: -18 }]}
        opacity={0.9}
        driftX={13}
        driftY={2}
        duration={8400}
        phase={-1}
        active={active}
      />
      <DriftingCloud
        source={MAP_ASSETS.cloudPuff}
        style={[styles.cloudPos, { width: artSize * 0.9, height: artSize * 0.9 * 0.576, left: -artSize * 0.36, bottom: artSize * 0.14 }]}
        opacity={0.78}
        driftX={11}
        driftY={3}
        duration={7600}
        phase={1}
        active={active}
      />
      <DriftingCloud
        source={MAP_ASSETS.cloudPuff}
        style={[styles.cloudPos, { width: artSize * 0.88, height: artSize * 0.88 * 0.576, right: -artSize * 0.34, bottom: artSize * 0.18 }]}
        opacity={0.74}
        driftX={12}
        driftY={3}
        duration={8900}
        phase={-1}
        flip
        active={active}
      />
      <DriftingCloud
        source={MAP_ASSETS.cloudWide}
        style={[styles.cloudPos, { width: artSize * 1.44, height: artSize * 1.44 * 0.364, left: -artSize * 0.22, top: artSize * 0.04 }]}
        opacity={0.38}
        driftX={18}
        driftY={2}
        duration={12200}
        phase={1}
        flip
        active={active}
      />
    </View>
  );
});

/** Medaglione dorato decorato con il numero centrato nel cerchio smeraldo (`(49.6%, 52.5%)` di `empty-locket.png`). */
function IslandMedallion({ number }: { number: number }) {
  return (
    <View style={styles.medallion} pointerEvents="none">
      <Image source={MAP_ASSETS.locket} style={styles.medallionImg} resizeMode="contain" />
      <View style={styles.medallionInner}>
        <Text fixed style={styles.medallionNumber}>{number}</Text>
      </View>
    </View>
  );
}

/** Nastro a pergamena con il nome dell'isola. */
function IslandRibbon({ label, locked, tris, active }: { label: string; locked?: boolean; tris?: boolean; active: boolean }) {
  return (
    <View style={[styles.ribbonWrap, locked ? styles.ribbonLockedWrap : null]}>
      <Image source={MAP_ASSETS.ribbon} style={[styles.ribbonImg, tris ? styles.ribbonTrisImg : null]} resizeMode="contain" />
      <Marquee style={[styles.ribbonText, locked ? styles.ribbonTextLocked : null]} containerStyle={styles.ribbonTextBox} align="center" active={active}>
        {label}
      </Marquee>
    </View>
  );
}

/** Mappa illustrata delle isole e griglia livelli dell'isola scelta (`docs/motore-livelli.md`). */
export function LevelPicker({ progress, islands, onPlay, top, isFocused = true, onIslandViewChange }: LevelPickerProps) {
  const insets = useSafeAreaInsets();
  const bottomPad = useTabBarPadding();
  const { width } = useWindowDimensions();
  const [selectedIslandId, setSelectedIslandId] = useState<string | null>(null);
  const [reason, setReason] = useState<{ text: string } | null>(null);
  const { t } = useTranslation();
  const { settings } = useSettings();
  const reduced = useReducedMotion();
  const islandViewProgress = useSharedValue(1);
  const islandViewAnimatedStyle = useAnimatedStyle(() => ({
    opacity: 0.72 + islandViewProgress.value * 0.28,
  }));

  useEffect(() => {
    if (reduced) {
      islandViewProgress.value = 1;
      return;
    }
    islandViewProgress.value = 0;
    islandViewProgress.value = withTiming(1, {
      duration: ISLAND_VIEW_TRANSITION_MS,
      easing: Easing.inOut(Easing.sin),
    });
  }, [islandViewProgress, reduced, selectedIslandId]);

  useEffect(() => {
    onIslandViewChange?.(selectedIslandId !== null);
  }, [selectedIslandId, onIslandViewChange]);

  useEffect(() => {
    if (!isFocused || selectedIslandId === null) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setSelectedIslandId(null);
      setReason(null);
      return true;
    });
    return () => sub.remove();
  }, [isFocused, selectedIslandId]);
  const prova = settings.testMode;
  const profile = settings.defaultProfile;
  const customBg = settings.bgPalette !== 'level';
  const bgFeltA = settings.bgPalette !== 'level' ? BG_PALETTE_COLORS[settings.bgPalette].feltA : MAP_SEA_COLOR;
  const bgFeltB = settings.bgPalette !== 'level' ? BG_PALETTE_COLORS[settings.bgPalette].feltB : '#0b2d24';
  const selectedIndex = islands.findIndex((island) => island.id === selectedIslandId);
  const selectedIsland = selectedIndex >= 0 ? islands[selectedIndex] : undefined;
  const selectedTris = selectedIslandId === 'tris';
  const selectedLevelIds = selectedIsland?.levelIds ?? (selectedTris ? trisLevelIds : []);
  const selectedName = selectedIsland ? islandName(selectedIsland.id, t) : t('trisLabel');
  const trisStars = trisLevelIds.reduce((sum, id) => sum + levelProgress(progress, id).stars, 0);
  const totalStars = islands.reduce((sum, island) => sum + islandStars(progress, island), 0) + trisStars;
  const selectedStars = selectedIsland ? islandStars(progress, selectedIsland) : trisStars;
  const selectedMaxStars = selectedLevelIds.length * 3;
  const selectedPct = selectedMaxStars > 0 ? Math.min(100, Math.round((selectedStars / selectedMaxStars) * 100)) : 0;

  useEffect(() => {
    if (!reason) return;
    const id = setTimeout(() => setReason(null), REASON_MS);
    return () => clearTimeout(id);
  }, [reason]);

  const firstClosed = islands.findIndex((island, index) => !islandStatus(progress, islands, index, false, t).open);
  const mapRows: IslandRow[] = islands.flatMap((island, index) => {
    const status = islandStatus(progress, islands, index, prova, t);
    return status.open || index === firstClosed
      ? [{ island, index, open: status.open, reason: status.open ? undefined : status.reason, teaser: !status.open && opensWithSpecialLevel(island) }]
      : [];
  });

  const artSize = Math.min(ISLAND_ART_MAX, Math.max(164, Math.round(width * 0.51)));
  const isMapView = !selectedIsland && !selectedTris;
  const showSeaBg = !customBg;
  const content = (
    <>
      {/* Sfondo pittorico del mare smeraldo */}
      {showSeaBg ? <Image source={MAP_ASSETS.seaBg} style={styles.seaBg} resizeMode="cover" /> : null}
      {showSeaBg && !isMapView ? <View style={styles.detailScrim} pointerEvents="none" /> : null}

      <View style={[styles.root, { paddingTop: insets.top + 10, paddingBottom: insets.bottom }]}>
        <TabHeader
          style={styles.header}
          left={
            !isMapView ? (
              <Pressable
                onPress={() => {
                  setSelectedIslandId(null);
                  setReason(null);
                }}
                style={({ pressed }) => [styles.backButton, pressed ? styles.levelPressed : null]}
                accessibilityRole="button"
                accessibilityLabel={t('backToIslands')}
                testID="btn-back-islands"
              >
                <Text style={styles.backText}>‹</Text>
              </Pressable>
            ) : null
          }
          title={isMapView ? 'Majoa Mahjong' : selectedName}
          scrollTitle={!isMapView}
          active={isFocused}
          subtitle={isMapView ? t('islandMap') : t('chooseLevel')}
          right={
            <View style={tabHeaderStyles.badge} accessibilityLabel={`${totalStars}`}>
              <Text style={styles.starsBadgeIcon}>★</Text>
              <Text style={tabHeaderStyles.badgeText}>{totalStars}</Text>
            </View>
          }
        />
        {top}
        <Animated.View testID="island-view-transition" style={[styles.islandViewTransition, islandViewAnimatedStyle]}>
          {selectedIsland || selectedTris ? (
            <>
            <View style={styles.islandCard}>
              <Image
                source={islandArtFor(selectedIsland ? selectedIsland.id : 'tris', selectedIsland ? selectedIndex : 99)}
                style={styles.islandCardArt}
                resizeMode="contain"
              />
              <View style={styles.islandCardBody}>
                <View style={styles.islandCardTop}>
                  <Text style={styles.islandCardStars}>{`★ ${selectedStars} / ${selectedMaxStars}`}</Text>
                  <View style={styles.profilePill}>
                    <Text style={styles.profilePillText}>{t(PROFILE_KEYS[profile])}</Text>
                  </View>
                </View>
                <View style={styles.progressTrack} accessibilityElementsHidden importantForAccessibility="no">
                  <View style={[styles.progressFill, { width: `${selectedPct}%` }]} />
                </View>
                {selectedTris ? <Text style={styles.islandCardNote}>{prova ? t('testModeShort') : t('trisRoomNote')}</Text> : null}
              </View>
            </View>
            {reason ? (
              <View style={styles.reason} accessibilityRole="alert" accessibilityLiveRegion="polite" testID="level-reason">
                <AppIcon name="lock" size={16} color={colors.accent} />
                <Text style={styles.reasonText}>{reason.text}</Text>
              </View>
            ) : null}
            <FlatList
              key={'levels-' + selectedIslandId}
              testID="island-level-grid"
              data={selectedIsland ? campaignLevelsFor(selectedIsland) : selectedTris ? trisLevelIds.map(campaignLevelById).filter((level) => level !== undefined) : []}
              keyExtractor={(level) => String(level.id)}
              numColumns={5}
              initialNumToRender={selectedLevelIds.length}
              extraData={`${prova}|${progress.coins}|${JSON.stringify(progress.levels)}`}
              contentContainerStyle={[styles.grid, { paddingBottom: bottomPad }]}
              columnWrapperStyle={styles.gridRow}
              renderItem={({ item }) => {
                const status = levelStatus(progress, islands, item.id, prova, t);
                const stars = levelProgress(progress, item.id).stars;
                const number = displayLevelNumber(islands, item.id);
                const tris = item.groupSize === 3;
                const mastered = status.open && stars === 3;
                const trisLabel = tris ? ` (${t('trisLabel')})` : '';
                const label = status.open
                  ? `${t('level', { n: number })}${trisLabel}, ${t('starsOfThree', { n: stars })}`
                  : `${t('level', { n: number })}${trisLabel}, ${t('lockedLv').toLowerCase()}. ${status.reason}`;
                return (
                  <Pressable
                    style={({ pressed }) => [
                      styles.level,
                      tris ? styles.levelTris : null,
                      mastered ? styles.levelMastered : null,
                      status.open ? null : styles.levelLocked,
                      pressed ? styles.levelPressed : null,
                    ]}
                    onPress={() => (status.open ? onPlay(item.id, profile) : setReason({ text: status.reason }))}
                    accessibilityRole="button"
                    accessibilityLabel={label}
                    testID={'level-' + item.id}
                  >
                    <View style={styles.levelNumber}>
                      {status.open ? null : <AppIcon name="lock" size={14} color="rgba(255,255,255,0.68)" />}
                      <Text style={[styles.levelText, status.open ? null : styles.levelTextLocked]}>{number}</Text>
                    </View>
                    {status.open ? (
                      <Text style={[styles.stars, stars === 0 ? styles.starsEmpty : null]}>{starsText(stars)}</Text>
                    ) : null}
                  </Pressable>
                );
              }}
            />
          </>
          ) : (
            <FlatList
              testID="island-map-list"
              data={mapRows}
              keyExtractor={(row) => row.island.id}
              contentContainerStyle={[styles.mapContent, { paddingBottom: bottomPad }]}
              showsVerticalScrollIndicator={false}
              removeClippedSubviews={false}
              ListHeaderComponent={
                <View style={styles.headerMist} pointerEvents="none">
                  <DriftingCloud source={MAP_ASSETS.cloudWide} style={styles.mistTopLeft} opacity={0.56} driftX={24} driftY={4} duration={6800} phase={1} active={isFocused} />
                  <DriftingCloud source={MAP_ASSETS.cloudPuff} style={styles.mistTopRight} opacity={0.5} driftX={20} driftY={5} duration={6200} phase={-1} active={isFocused} />
                </View>
              }
              renderItem={({ item, index }) => {
              const stars = islandStars(progress, item.island);
              const maxStars = item.island.levelIds.length * 3;
              const completed = item.open && maxStars > 0 && stars >= maxStars;
              const name = islandName(item.island.id, t);
              const onLeft = index % 2 === 0;
              const isLast = index === mapRows.length - 1;
              const showTris = isTrisRoomOpen(progress, islands, prova) && trisLevelIds.length > 0;
              const label = [t('islandLabel', { n: item.index + 1 }), name, t('islandProgress', { stars, max: maxStars }), item.reason, item.teaser ? t('teaserLocked') : undefined]
                .filter(Boolean)
                .join('. ');

              return (
                <View style={styles.mapStep}>
                  <View style={[styles.mapRow, onLeft ? styles.mapRowLeft : styles.mapRowRight]}>
                    <Pressable
                      onPress={() => item.open && setSelectedIslandId(item.island.id)}
                      disabled={!item.open}
                      style={({ pressed }) => [styles.islandNode, { width: artSize + 24 }, pressed ? styles.islandPressed : null]}
                      accessibilityRole="button"
                      accessibilityLabel={label}
                      accessibilityState={{ disabled: !item.open }}
                      testID={'island-' + item.island.id}
                    >
                      {/* Strato posteriore di nuvole per isole chiuse */}
                      {!item.open ? <CloudBack artSize={artSize} active={isFocused} /> : null}

                      {/* Illustrazione dell'isola scontornata */}
                      <View style={[styles.artWrap, { width: artSize, height: artSize }]}>
                        <Image
                          source={islandArtFor(item.island.id, item.index)}
                          style={[{ width: artSize, height: artSize }, !item.open ? styles.artLocked : null]}
                          resizeMode="contain"
                        />
                      </View>

                      {/* Banco di nuvole pittoriche + lucchetto d'oro per le isole chiuse */}
                      {!item.open ? <CloudVeil artSize={artSize} active={isFocused} /> : null}
                      {!item.open ? (
                        <View style={[styles.lockOverlay, { height: artSize }]} pointerEvents="none">
                          <Image source={MAP_ASSETS.lockGold} style={styles.lockImg} resizeMode="contain" />
                        </View>
                      ) : null}

                      {/* Medaglione dorato con numero e corona */}
                      <IslandMedallion number={item.index + 1} />

                      {/* Spunta verde per isola completata */}
                      {completed ? (
                        <View style={styles.doneBadge}>
                          <Text fixed style={styles.doneText}>✓</Text>
                        </View>
                      ) : null}

                      {/* Nastro a pergamena con il nome dell'isola */}
                      <IslandRibbon label={name} locked={!item.open} active={isFocused} />

                      {/* Stelle o requisito di sblocco */}
                      <View style={styles.statPill}>
                        {item.open ? (
                          <Text style={styles.statText}>{`${starsText(completed ? 3 : stars > 0 ? 2 : 0)} ${stars} / ${maxStars} ★`}</Text>
                        ) : (
                          <Text style={styles.reasonPillText}>{item.reason}</Text>
                        )}
                      </View>

                      {item.teaser ? (
                        <Text style={styles.islandTeaser} testID={'teaser-' + item.island.id}>
                          {t('teaserLocked')}
                        </Text>
                      ) : null}
                    </Pressable>
                  </View>
                  {!isLast || showTris ? <DottedPath fromLeft={onLeft} toCenter={isLast && showTris} /> : null}
                </View>
              );
            }}
            ListFooterComponent={
              <View style={styles.footerWrap}>
                {isTrisRoomOpen(progress, islands, prova) && trisLevelIds.length > 0 ? (
                  <Pressable
                    onPress={() => setSelectedIslandId('tris')}
                    style={({ pressed }) => [styles.islandNode, { width: artSize + 36 }, pressed ? styles.islandPressed : null]}
                    accessibilityRole="button"
                    accessibilityLabel={t('trisLabel')}
                    testID="island-tris"
                  >
                    <View style={[styles.artWrap, { width: artSize + 14, height: artSize + 14 }]}>
                      <Image
                        source={islandArtFor('tris', 99)}
                        style={{ width: artSize + 14, height: artSize + 14 }}
                        resizeMode="contain"
                      />
                    </View>
                    <IslandRibbon label={t('trisLabel')} tris active={isFocused} />
                    <View style={styles.statPill}>
                      <Text style={styles.statText}>{`${prova ? t('testModeShort') : t('trisRoomNote')} · ${trisStars} / ${trisLevelIds.length * 3} ★`}</Text>
                    </View>
                  </Pressable>
                ) : (
                  <View style={styles.bottomClouds} pointerEvents="none">
                    <DriftingCloud source={MAP_ASSETS.cloudWide} style={styles.bottomCloudImg} opacity={0.55} driftX={18} duration={13200} phase={-1} active={isFocused} />
                  </View>
                )}
              </View>
            }
          />
          )}
        </Animated.View>
      </View>
    </>
  );

  // Evita la rasterizzazione Skia e l'overdraw di FeltBackground quando seaBg copre tutto lo schermo.
  if (showSeaBg) {
    return (
      <View style={styles.seaBgRoot} testID="level-picker-bg">
        {content}
      </View>
    );
  }

  return (
    <FeltBackground colorA={bgFeltA} colorB={bgFeltB} cyRatio={0.2} testID="level-picker-bg">
      {content}
    </FeltBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'transparent' },
  islandViewTransition: { flex: 1 },
  seaBgRoot: { flex: 1, backgroundColor: '#0b2d24' },
  seaBg: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none' },
  detailScrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(6, 26, 21, 0.56)' },
  header: { paddingHorizontal: 14 },
  starsBadgeIcon: { fontSize: 16, color: colors.accent },
  backButton: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.34)', borderWidth: 1, borderColor: 'rgba(232,180,58,0.4)' },
  backText: { color: '#fdf5df', fontSize: 28, lineHeight: 30, fontFamily: fontFamilies.bodyBold },
  islandCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 14,
    marginTop: 10,
    marginBottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    backgroundColor: 'rgba(10, 38, 31, 0.86)',
    borderWidth: 1,
    borderColor: 'rgba(232, 180, 58, 0.28)',
  },
  islandCardArt: { width: 62, height: 62 },
  islandCardBody: { flex: 1, gap: 7 },
  islandCardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  islandCardStars: { fontFamily: fontFamilies.bodyExtraBold, fontSize: 16, color: '#f5d27a' },
  islandCardNote: { fontFamily: fontFamilies.bodyBold, fontSize: 12, color: '#cfe0d9' },
  profilePill: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.34)',
    borderWidth: 1,
    borderColor: 'rgba(232,180,58,0.3)',
  },
  profilePillText: { fontFamily: fontFamilies.bodyBold, fontSize: 12, color: '#fdf5df' },
  progressTrack: { height: 8, borderRadius: 4, borderWidth: 0, backgroundColor: 'rgba(0,0,0,0.42)', overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4, backgroundColor: '#e8b43a' },
  reason: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 14, marginBottom: 10, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12, backgroundColor: colors.panelHeavy, borderWidth: 1, borderColor: 'rgba(232,180,58,0.3)' },
  reasonText: { flex: 1, color: colors.ink, fontSize: 14, textAlign: 'left', fontFamily: fontFamilies.bodyBold },
  grid: { paddingHorizontal: 14, gap: 10 },
  gridRow: { gap: 10 },
  level: {
    flex: 1,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: '#f6edd2',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)',
    borderBottomWidth: 4,
    borderBottomColor: '#c4b183',
  },
  levelTris: { backgroundColor: '#ffe6be', borderColor: 'rgba(255,222,150,0.85)', borderBottomColor: '#c7934f' },
  levelMastered: { borderWidth: 1.5, borderColor: '#e8b43a', borderBottomWidth: 4, borderBottomColor: '#b5841d' },
  levelLocked: {
    backgroundColor: 'rgba(8, 30, 24, 0.6)',
    borderColor: 'rgba(140, 200, 180, 0.16)',
    borderBottomWidth: 2,
    borderBottomColor: 'rgba(0, 0, 0, 0.35)',
  },
  levelPressed: { opacity: 0.85, transform: [{ scale: 0.96 }] },
  levelNumber: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 },
  levelText: { fontSize: 18, color: colors.edge2, fontFamily: fontFamilies.title },
  levelTextLocked: { fontSize: 15, color: 'rgba(255,255,255,0.62)' },
  stars: { fontSize: 11, color: '#c48900', marginTop: 1, fontFamily: fontFamilies.title },
  starsEmpty: { color: '#b8a882' },
  // Mappa illustrata con asset pittorici
  mapContent: { paddingTop: 4, paddingHorizontal: 10 },
  headerMist: { height: 22, position: 'relative', overflow: 'visible' },
  mistTopLeft: { position: 'absolute', width: 250, height: 91, left: -74, top: 0 },
  mistTopRight: { position: 'absolute', width: 175, height: 101, right: -46, top: 0 },
  mapStep: { width: '100%' },
  mapRow: { flexDirection: 'row', width: '100%' },
  mapRowLeft: { justifyContent: 'flex-start', paddingLeft: 2 },
  mapRowRight: { justifyContent: 'flex-end', paddingRight: 2 },
  islandNode: { alignItems: 'center', position: 'relative' },
  islandPressed: { opacity: 0.9, transform: [{ scale: 0.975 }] },
  artWrap: { alignItems: 'center', justifyContent: 'center' },
  artLocked: { opacity: 0.78 },
  cloudLayer: { position: 'absolute', top: 0, right: 0, left: 0 },
  cloudPos: { position: 'absolute' },
  cloudImg: { width: '100%', height: '100%' },
  cloudFlip: { transform: [{ scaleX: -1 }] },
  lockOverlay: { position: 'absolute', top: 0, right: 0, left: 0, paddingTop: 58, alignItems: 'center', justifyContent: 'center' },
  lockImg: { width: 46, height: 63 },
  medallion: { position: 'absolute', top: 4, left: 6, width: 52, height: 58 },
  medallionImg: { position: 'absolute', top: 0, left: 0, width: 52, height: 58 },
  // Bbox del disco smeraldo dentro `empty-locket.png` (172×192): y 37..164 -> top 11.2, bottom 8.5 su altezza 58
  medallionInner: { position: 'absolute', top: 11, bottom: 8, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  medallionNumber: { fontFamily: fontFamilies.title, fontSize: 19, lineHeight: 22, includeFontPadding: false, textAlign: 'center', color: '#f9ebbf', textShadowColor: 'rgba(0,0,0,0.65)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  doneBadge: {
    position: 'absolute',
    right: 14,
    bottom: 66,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#239e51',
    borderWidth: 2,
    borderColor: '#f6efd9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneText: { color: '#ffffff', fontSize: 17, fontFamily: fontFamilies.bodyExtraBold },
  ribbonWrap: {
    marginTop: -28,
    width: 214,
    height: 57,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ribbonLockedWrap: { opacity: 0.92 },
  ribbonImg: { position: 'absolute', width: 214, height: 57 },
  ribbonTrisImg: { width: 224, height: 60 },
  // Il margine che il nastro lascia alle code sta sul riquadro, così il testo scorre solo nella parte piana
  ribbonTextBox: { alignSelf: 'stretch', marginHorizontal: 38, paddingBottom: 2 },
  ribbonText: {
    fontFamily: fontFamilies.title,
    fontSize: 15,
    color: colors.btnInk,
  },
  ribbonTextLocked: { color: '#53452c' },
  statPill: {
    marginTop: -4,
    paddingHorizontal: 13,
    paddingVertical: 3,
    borderRadius: 12,
    backgroundColor: 'rgba(8,28,22,0.72)',
    borderWidth: 1,
    borderColor: 'rgba(232,180,58,0.28)',
  },
  statText: { fontFamily: fontFamilies.bodyBold, fontSize: 12, color: '#f5d27a' },
  reasonPillText: { fontFamily: fontFamilies.bodyBold, fontSize: 11, color: colors.ink },
  islandTeaser: { marginTop: 3, color: '#ffd97a', fontSize: 12, fontFamily: fontFamilies.bodyBold, textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.6)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  pathContainer: { height: 54, width: '100%', position: 'relative', marginTop: 2, marginBottom: 0 },
  pathGlow: {
    position: 'absolute',
    width: 16,
    height: 16,
    marginLeft: -8,
    marginTop: -8,
    borderRadius: 8,
    backgroundColor: 'rgba(255,220,120,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pathDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ffe07a',
  },
  footerWrap: { alignItems: 'center', marginTop: 0 },
  bottomClouds: { height: 64, width: '100%', alignItems: 'center', justifyContent: 'flex-end', overflow: 'visible' },
  bottomCloudImg: { width: '120%', height: 110 },
});
