import { Tabs, useSegments } from 'expo-router';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../components/Icon';
import { Txt } from '../../components/Txt';
import { t } from '../../lib/t';
import { theme } from '../../lib/theme';

const icon = (name: IconName) =>
  function TabIcon({ color }: { color: unknown }) {
    return <Icon name={name} size={24} color={typeof color === 'string' ? color : theme.color.ink} />;
  };
const tab = (title: string, name: IconName) => ({
  title,
  tabBarAccessibilityLabel: title,
  tabBarIcon: icon(name),
  tabBarLabel: function TabLabel({ focused }: { focused: boolean }) {
    // Tope de letra: la barra tiene alto fijo.
    return (
      <Txt variant="small" weight={focused ? 600 : 500} color={focused ? 'violet' : 'faint'} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={1.3} style={styles.label}>
        {title}
      </Txt>
    );
  },
});

/** Barra flotante: solo en la raíz de cada pestaña. Las pantallas de adentro tienen su botón de volver. */
export default function TabsLayout() {
  const { bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const inside = useSegments().length > 2;
  const { tabBar } = theme;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarLabelPosition: 'below-icon',
        tabBarActiveTintColor: theme.color.violet,
        tabBarInactiveTintColor: theme.color.faint,
        tabBarStyle: {
          display: inside ? 'none' : 'flex',
          position: 'absolute',
          bottom: Math.max(tabBar.bottom, bottom),
          marginHorizontal: Math.max(tabBar.side, (width - theme.maxWidth) / 2),
          height: tabBar.height,
          paddingTop: 0,
          paddingBottom: 0,
          paddingHorizontal: 4,
          borderTopWidth: 0,
          borderRadius: theme.pill,
          backgroundColor: theme.color.card,
          boxShadow: theme.shadow,
          elevation: 0,
        },
        tabBarItemStyle: { height: tabBar.height, paddingTop: 6 },
        sceneStyle: { backgroundColor: theme.color.bg },
      }}
    >
      <Tabs.Screen name="index" options={tab(t('UI_TAB_HOME'), 'home')} />
      <Tabs.Screen name="expediente" options={tab(t('UI_TAB_FILE'), 'folder')} />
      <Tabs.Screen name="avisos" options={tab(t('UI_TAB_NOTICES'), 'seal')} />
      <Tabs.Screen name="mi-plata/index" options={tab(t('UI_TAB_MONEY'), 'coins')} />
    </Tabs>
  );
}
const styles = StyleSheet.create({ label: { fontSize: 11, lineHeight: 14, marginTop: 1, letterSpacing: -0.2 } });
