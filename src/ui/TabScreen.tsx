import { createContext, useContext, type ReactNode } from 'react';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { useBigUi } from './SettingsProvider';

/** Altezza base della barra in basso flottante (escluso il margine di sistema inferiore). */
export const TAB_BAR_BASE_HEIGHT = 64;

/** La barra (senza il margine di sistema): più alta di 10 dp con «Testi e pulsanti più grandi». */
export function useTabBarHeight(): number {
  return useBigUi() ? TAB_BAR_BASE_HEIGHT + 10 : TAB_BAR_BASE_HEIGHT;
}

/** Spazio extra consigliato tra l'ultimo elemento e il bordo superiore della barra. */
export const TAB_BAR_CONTENT_GAP = 16;

const TabBarHeightContext = createContext(0);

/** Spazio inferiore da dare agli elenchi dentro `TabScreen` per non finire coperti dalla barra flottante. */
export function useTabBarPadding(extra = TAB_BAR_CONTENT_GAP): number {
  return useContext(TabBarHeightContext) + extra;
}

/**
 * Contenuto di una scheda della barra in basso. La barra si prende da sola il margine di sicurezza inferiore (gesti di
 * sistema): le schermate che stanno dentro non lo aggiungono, o resterebbe uno spazio vuoto sopra la barra.
 * Espone comunque l'altezza totale della barra flottante tramite `useTabBarPadding()`.
 */
export function TabScreen({ children }: { children: ReactNode }) {
  const base = useTabBarHeight();
  return (
    <SafeAreaInsetsContext.Consumer>
      {(insets) => {
        const padBottom = Math.max(8, insets?.bottom ?? 0);
        const barHeight = base + padBottom + 1;
        return (
          <TabBarHeightContext.Provider value={barHeight}>
            <SafeAreaInsetsContext.Provider value={insets && { ...insets, bottom: 0 }}>{children}</SafeAreaInsetsContext.Provider>
          </TabBarHeightContext.Provider>
        );
      }}
    </SafeAreaInsetsContext.Consumer>
  );
}
