import { useRouter } from 'expo-router';
import { SettingsScreen } from '../ui/SettingsScreen';

/**
 * Le Impostazioni aperte dalla partita: sopra di lei, con la freccia per tornarci. Non è la scheda `/settings`: aprirla da qui
 * metterebbe in pila una seconda copia di tutte le schede, e Indietro porterebbe alla mappa invece che alla partita.
 */
export default function GameSettings() {
  const router = useRouter();
  return <SettingsScreen onBack={() => router.back()} />;
}
