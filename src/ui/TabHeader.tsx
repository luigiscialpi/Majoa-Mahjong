import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Text } from './AppText';
import { Marquee } from './Marquee';
import { fontFamilies } from './theme/typography';

export type TabHeaderProps = {
  title: string;
  subtitle?: string | null;
  subtitleStyle?: StyleProp<TextStyle>;
  left?: ReactNode;
  right?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Titolo lungo (nome di un'isola): scorre invece di rimpicciolirsi. Il nome del gioco resta fermo. */
  scrollTitle?: boolean;
  active?: boolean;
};

/** Intestazione condivisa delle schede principali: eventuale azione a sinistra, titolo e sottotitolo, badge o controlli a destra. */
export function TabHeader({ title, subtitle, subtitleStyle, left, right, style, scrollTitle = false, active }: TabHeaderProps) {
  return (
    <View style={[tabHeaderStyles.header, style]}>
      <View style={tabHeaderStyles.left}>
        {left}
        <View style={[tabHeaderStyles.texts, scrollTitle ? tabHeaderStyles.scrolling : null]}>
          {scrollTitle ? (
            <Marquee style={tabHeaderStyles.title} accessibilityRole="header" active={active}>
              {title}
            </Marquee>
          ) : (
            <Text style={tabHeaderStyles.title} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>
              {title}
            </Text>
          )}
          {subtitle ? <Text style={[tabHeaderStyles.subtitle, subtitleStyle]}>{subtitle}</Text> : null}
        </View>
      </View>
      {right}
    </View>
  );
}

export const tabHeaderStyles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 52, marginBottom: 2 },
  left: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, marginRight: 8 },
  texts: { flexShrink: 1 },
  scrolling: { flex: 1, minWidth: 0 },
  title: {
    fontFamily: fontFamilies.title,
    fontSize: 30,
    color: '#fdf5df',
    textShadowColor: 'rgba(0,0,0,0.55)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  subtitle: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 13,
    color: '#e6f1eb',
    marginTop: -2,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.44)',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: 'rgba(232,180,58,0.65)',
  },
  badgeText: { fontFamily: fontFamilies.bodyExtraBold, fontSize: 16, color: '#fdf5df' },
});
