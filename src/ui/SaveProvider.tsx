import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Text } from './AppText';
import { loadHome, type Home } from '../application/saveFlow';
import { campaignSignatures } from '../infrastructure/content/campaignLevels';
import type { SaveStore } from '../application/saveStore';
import type { Progress } from '../domain/progress';
import { useTranslation } from '../infrastructure/i18n';
import { Button } from './Button';

/** Archivio e stato letto all'avvio (progressi e partita in corso), per le schermate. */
export type Saves = {
  store: SaveStore;
  home: Home;
  /** Rilegge dall'archivio progressi e partita in corso (per esempio quando si torna alla home). */
  reload: () => Promise<void>;
  /** Aggiorna i progressi in memoria dopo una vittoria. */
  setProgress: (progress: Progress) => void;
};

const SavesContext = createContext<Saves | null>(null);

export function useSaves(): Saves {
  const saves = useContext(SavesContext);
  if (!saves) throw new Error('useSaves fuori da SaveProvider');
  return saves;
}

type State = { kind: 'loading' } | { kind: 'failed' } | { kind: 'ready'; store: SaveStore; home: Home };

function sameHome(a: Home, b: Home): boolean {
  if (a.progress.ok !== b.progress.ok || a.resume.kind !== b.resume.kind) return false;
  if (a.progress.ok && b.progress.ok && JSON.stringify(a.progress.value) !== JSON.stringify(b.progress.value)) return false;
  if (!a.progress.ok && !b.progress.ok && a.progress.error.kind !== b.progress.error.kind) return false;
  if (a.resume.kind === 'ready' && b.resume.kind === 'ready') {
    const ai = a.resume.info;
    const bi = b.resume.info;
    return ai.levelId === bi.levelId && ai.profile === bi.profile && ai.seconds === bi.seconds && ai.remaining === bi.remaining && a.resume.saved.events.length === b.resume.saved.events.length;
  }
  if (a.resume.kind === 'broken' && b.resume.kind === 'broken') {
    return a.resume.error.kind === b.resume.error.kind && a.resume.saved?.levelId === b.resume.saved?.levelId;
  }
  return true;
}

/**
 * Apre l'archivio e legge progressi e partita in corso prima di mostrare le schermate: durante il caricamento una
 * schermata d'attesa, se l'archivio non si apre un messaggio con «Riprova».
 */
export function SaveProvider({ open, children }: { open: () => Promise<SaveStore>; children: ReactNode }) {
  const { t } = useTranslation();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const storeRef = useRef<SaveStore | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const store = storeRef.current ?? (await open());
        storeRef.current = store;
        const home = await loadHome(store, campaignSignatures);
        if (!cancelled) setState({ kind: 'ready', store, home });
      } catch {
        if (!cancelled) setState({ kind: 'failed' });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, attempt]);

  const reload = useCallback(async () => {
    const store = storeRef.current;
    if (!store) return;
    const home = await loadHome(store, campaignSignatures);
    // Non notificare tutte le schede montate (Mappa, Giochi, Album) se progressi e partita salvata non sono cambiati.
    setState((s) => (s.kind === 'ready' && sameHome(s.home, home) ? s : s.kind === 'ready' ? { ...s, home } : s));
  }, []);
  const setProgress = useCallback((progress: Progress) => setState((s) => (s.kind === 'ready' ? { ...s, home: { ...s.home, progress: { ok: true, value: progress } } } : s)), []);
  const value = useMemo(() => (state.kind === 'ready' ? { store: state.store, home: state.home, reload, setProgress } : null), [state, reload, setProgress]);

  if (state.kind === 'loading') {
    return (
      <View style={styles.center} testID="saves-loading">
        <ActivityIndicator size="large" color="#1f6b57" />
        <Text style={styles.text}>{t('saveLoading')}</Text>
      </View>
    );
  }
  if (state.kind === 'failed') {
    return (
      <View style={styles.center} testID="saves-failed">
        <Text style={styles.title}>{t('saveOpenErrorTitle')}</Text>
        <Text style={styles.text}>{t('saveOpenErrorBody')}</Text>
        <Button
          label={t('retry')}
          kind="primary"
          onPress={() => {
            setState({ kind: 'loading' });
            setAttempt((a) => a + 1);
          }}
          testID="btn-retry-open"
        />
      </View>
    );
  }
  return <SavesContext.Provider value={value}>{children}</SavesContext.Provider>;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, backgroundColor: '#1c1426' },
  title: { color: '#ffffff', fontSize: 20, fontWeight: '800', textAlign: 'center' },
  text: { color: 'rgba(255,255,255,0.85)', fontSize: 16, textAlign: 'center' },
});
