import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../components/Icon';
import { t } from '../../lib/t';
import { theme } from '../../lib/theme';

const icon = (name: IconName) =>
  function TabIcon({ color }: { color: unknown }) {
    return <Icon name={name} size={24} color={typeof color === 'string' ? color : theme.color.ink} />;
  };

export default function TabsLayout() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.color.brand,
        tabBarInactiveTintColor: theme.color.soft,
        tabBarStyle: { backgroundColor: theme.color.card, borderTopColor: theme.color.line, height: 66 + bottom, paddingTop: 6 },
        tabBarItemStyle: { minHeight: theme.touch },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        sceneStyle: { backgroundColor: theme.color.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('UI_TAB_HOME'), tabBarIcon: icon('home') }} />
      <Tabs.Screen name="expediente" options={{ title: t('UI_TAB_FILE'), tabBarIcon: icon('folder') }} />
      <Tabs.Screen name="avisos" options={{ title: t('UI_TAB_NOTICES'), tabBarIcon: icon('seal') }} />
      <Tabs.Screen name="mi-plata/index" options={{ title: t('UI_TAB_MONEY'), tabBarIcon: icon('coin') }} />
    </Tabs>
  );
}
