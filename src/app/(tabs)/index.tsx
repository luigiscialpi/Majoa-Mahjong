import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { HomeScreen } from '../../ui/HomeScreen';
import { useSaves } from '../../ui/SaveProvider';
import { TabScreen } from '../../ui/TabScreen';

export default function Home() {
  const router = useRouter();
  const { store, home, reload } = useSaves();
  const [focused, setFocused] = useState(true);
  // Tornando dalla partita la home rilegge l'archivio: la scheda «Continua» e le stelle riflettono ciò che è salvato.
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      void reload();
      return () => setFocused(false);
    }, [reload]),
  );
  return (
    <TabScreen>
      <HomeScreen
        home={home}
        store={store}
        isFocused={focused}
        onPlay={(level, profile) => router.push({ pathname: '/play', params: { level: String(level), profile } })}
        onResume={() => router.push({ pathname: '/play', params: { resume: '1' } })}
        onReload={reload}
      />
    </TabScreen>
  );
}
