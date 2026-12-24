import type { ReactNode } from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { CARDBOARD } from './cardboardStyle';
import { useCardboardUri } from './cardboardImage';

export type CardboardProps = {
  width: number;
  height: number;
  radius: number;
  /** Di quanto sporge in basso l'ombra piena, in dp (`0 Npx 0` dell'originale); 0, o niente, per nessuna ombra. */
  shadow?: number;
  /** Primo e secondo colore del gradiente, di solito quelli del cartone dell'originale; se sono uguali il fondo è a tinta unita. */
  from?: string;
  to?: string;
  /** Colore dell'ombra piena; di solito quello del cartone dell'originale (nero al 35%). */
  shadowColor?: string;
  /** Per esempio un'opacità per tutto il riquadro, ombra compresa. */
  style?: StyleProp<ViewStyle>;
  testID?: string;
  children?: ReactNode;
};

/**
 * Il fondo di cartone dell'originale: gradiente a 145° e ombra piena senza sfocatura, che l'`elevation` di Android non sa fare.
 * Il gradiente è un'immagine disegnata una volta per misura e colori (`useCardboardUri`) e, finché non è pronta, il fondo è
 * il primo colore. Il contenuto sta sopra, dentro gli angoli arrotondati.
 */
export function Cardboard({ width, height, radius, shadow = 0, from = CARDBOARD.from, to = CARDBOARD.to, shadowColor = CARDBOARD.shadow, style, testID, children }: CardboardProps) {
  // Con lo stesso colore all'inizio e alla fine non c'è gradiente da disegnare: resta il fondo piatto
  const uri = useCardboardUri({ width, height, radius, from, to, angle: CARDBOARD.angle }, from !== to);
  return (
    <View style={[{ width, height }, style]} testID={testID}>
      {shadow > 0 ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: shadow, width, height, borderRadius: radius, backgroundColor: shadowColor }} /> : null}
      {/* `borderWidth` esplicito: con `overflow: 'hidden'` e senza, su Android Fabric i figli vengono ritagliati (`docs/rendering.md`) */}
      <View style={{ width, height, borderRadius: radius, borderWidth: 0, overflow: 'hidden', backgroundColor: from }}>
        {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} onError={(event) => console.warn(`[cardboard] immagine non decodificata: ${String(event.nativeEvent?.error)}`)} /> : null}
        {children}
      </View>
    </View>
  );
}
