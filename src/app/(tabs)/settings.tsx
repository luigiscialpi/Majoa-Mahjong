import { useIsFocused } from 'expo-router';
import { SettingsScreen } from '../../ui/SettingsScreen';
import { TabScreen } from '../../ui/TabScreen';

export default function SettingsRoute() {
  const focused = useIsFocused();
  return (
    <TabScreen>
      <SettingsScreen isFocused={focused} />
    </TabScreen>
  );
}
