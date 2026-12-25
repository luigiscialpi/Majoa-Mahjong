import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { fontFamilies } from './theme/typography';

export type TabHeaderProps = {
  title: string;
  subtitle?: string | null;
  subtitleStyle?: StyleProp<TextStyle>;
  right?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/** Intestazione condivisa delle schede principali: titolo e sottotitolo a sinistra, badge o controlli a destra. */
export function TabHeader({ title, subtitle, subtitleStyle, right, style }: TabHeaderProps) {
  return (
    <View style={[tabHeaderStyles.header, style]}>
      <View style={tabHeaderStyles.texts}>
        <Text style={tabHeaderStyles.title} accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? <Text style={[tabHeaderStyles.subtitle, subtitleStyle]}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

export const tabHeaderStyles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 52, marginBottom: 2 },
  texts: { flexShrink: 1 },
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
