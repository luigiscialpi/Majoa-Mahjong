import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from './AppText';
import { Marquee } from './Marquee';
import { useBigUi } from './SettingsProvider';
import { PUZZLE_HINTS } from '../domain/puzzles';
import { useTranslation } from '../infrastructure/i18n';
import { Button } from './Button';
import { ConfirmDialog } from './ConfirmDialog';
import { FeltBackground } from './FeltBackground';
import { GiftDialog } from './GiftDialog';
import { colors } from './theme/colors';
import { fontFamilies } from './theme/typography';
import type { PuzzleSession } from './usePuzzleSession';

export type PuzzleFrameProps = {
  /** Prefisso dei `testID` (`memory` dà `memory-back`, `memory-coins`, `memory-hint`, ...). */
  prefix: string;
  title: string;
  session: PuzzleSession;
  /** Riga di informazione (tentativi, errori) e il suo `testID`. */
  info: string;
  infoTestID: string;
  hintsUsed: number;
  onHint: () => void;
  /** Messaggio dell'aiuto; con un aiuto già usato si aggiunge il tetto delle 2 stelle. */
  note: string | null;
  children: ReactNode;
};

/**
 * La cornice comune dei rompicapi: testata con indietro, titolo e ✨, riga di informazione con l'aiuto, messaggio, il gioco
 * e l'esito. Senza ✨ o con la scrittura fallita mostra l'avviso al posto del gioco.
 */
export function PuzzleFrame({ prefix, title, session, info, infoTestID, hintsUsed, onHint, note, children }: PuzzleFrameProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const big = useBigUi();
  const { phase, result } = session;

  if (phase === 'no-coins' || phase === 'failed') {
    return (
      <FeltBackground testID={`${prefix}-bg`}>
        <View style={[styles.notice, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
          <Text style={styles.noticeText} testID={`${prefix}-notice`}>{phase === 'no-coins' ? t('pzNoCoins') : t('progressReadErrorTitle')}</Text>
          <Button label={t('backToGames')} onPress={() => void session.exit()} kind="primary" testID={`${prefix}-notice-exit`} />
        </View>
      </FeltBackground>
    );
  }

  const padding = { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 8 };
  const page = (
    <>
      <View style={styles.header}>
        <Pressable onPress={() => void session.exit()} style={styles.backBtn} accessibilityRole="button" accessibilityLabel={t('backToGames')} testID={`${prefix}-back`}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <Marquee style={styles.title} containerStyle={styles.titleBox} accessibilityRole="header">
          {title}
        </Marquee>
        <Text style={styles.coins} testID={`${prefix}-coins`}>{`✨ ${session.coins}`}</Text>
      </View>
      <View style={styles.infoRow}>
        <Text style={styles.info} testID={infoTestID}>{info}</Text>
        <Button label={t('aidBtn', { n: Math.max(0, PUZZLE_HINTS - hintsUsed) })} onPress={onHint} disabled={phase !== 'playing'} testID={`${prefix}-hint`} />
      </View>
      <View style={styles.noteSlot}>
        {note ? <Text style={styles.note} testID={`${prefix}-note`}>{hintsUsed > 0 ? `${note} · ${t('aidCap')}` : note}</Text> : null}
      </View>
      {children}
    </>
  );

  return (
    <FeltBackground testID={`${prefix}-bg`}>
      {/* Con i testi grandi la cornice è più alta: la pagina scorre invece di tagliare il gioco. Lo `ScrollView` è quello di
          gesture-handler, che si coordina con i trascinamenti di Labirinto e «Collega le coppie» */}
      {big ? (
        <ScrollView contentContainerStyle={[styles.root, styles.grow, padding]}>{page}</ScrollView>
      ) : (
        <View style={[styles.root, styles.fill, padding]}>{page}</View>
      )}
      {session.asking ? (
        <ConfirmDialog
          title={t('pzLeaveTitle')}
          body={t('pzLeaveBody')}
          onDismiss={session.stay}
          testID={`${prefix}-leave`}
          actions={[
            { label: t('exitAppStay'), primary: true, onPress: session.stay, testID: `${prefix}-leave-stay` },
            { label: t('exitAppConfirm'), onPress: () => void session.leave(), testID: `${prefix}-leave-confirm` },
          ]}
        />
      ) : null}
      {result ? (
        <GiftDialog
          title={t('pzWinTitle')}
          body={`${'★'.repeat(result.stars)}${'☆'.repeat(3 - result.stars)}\n${result.coins > 0 ? t('pzWinFirst', { n: result.coins }) : t('pzWinAgain')}`}
          onClose={() => void session.exit()}
          testID={`${prefix}-win`}
        />
      ) : null}
    </FeltBackground>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: 16 },
  fill: { flex: 1 },
  grow: { flexGrow: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  backBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.panel, alignItems: 'center', justifyContent: 'center' },
  backText: { fontSize: 28, color: colors.ink, marginTop: -2 },
  titleBox: { flex: 1, minWidth: 0 },
  title: { fontFamily: fontFamilies.title, fontSize: 22, color: colors.ink },
  coins: { fontFamily: fontFamilies.bodyBold, fontSize: 16, color: colors.ink },
  infoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 8 },
  info: { fontFamily: fontFamilies.bodyBold, fontSize: 16, color: colors.ink },
  noteSlot: { minHeight: 40, justifyContent: 'center', marginBottom: 4 },
  note: { fontFamily: fontFamilies.body, fontSize: 14, lineHeight: 19, color: colors.inkSoft },
  notice: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 24, paddingHorizontal: 24 },
  noticeText: { fontFamily: fontFamilies.body, fontSize: 17, color: colors.ink, textAlign: 'center' },
});
