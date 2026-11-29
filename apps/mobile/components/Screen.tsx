import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from '../lib/t';
import { theme } from '../lib/theme';
import { Icon } from './Icon';
import { Txt } from './Txt';

/** Alto de la franja de demo, que va encima de toda pantalla. */
const BANNER = 34;

interface Props {
  children?: ReactNode;
  title?: string;
  /** `page` en las pestañas; `inline` va en la misma línea que el botón de volver. */
  titleLook?: 'title' | 'page' | 'inline';
  back?: boolean;
  /** A la derecha del título. */
  aside?: ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
  /** Pantalla raíz de una pestaña: deja libre el espacio de la barra flotante. */
  tab?: boolean;
  gap?: number;
  onRefresh?: () => void;
  refreshing?: boolean;
}

export function Screen({ children, title, titleLook = 'title', back = false, aside, header, footer, tab = false, gap = 16, onRefresh, refreshing = false }: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { tabBar } = theme;
  const bottom = tab ? tabBar.height + Math.max(tabBar.bottom, insets.bottom) + 24 : footer ? 24 : Math.max(24, insets.bottom + 8);
  const inline = titleLook === 'inline';
  const heading =
    title === undefined ? null : (
      <View style={[styles.titleRow, aside !== undefined && !back && titleLook === 'title' ? styles.lower : null]}>
        <Txt variant={titleLook === 'page' ? 'page' : 'title'} style={[styles.title, inline ? styles.inline : null]}>
          {title}
        </Txt>
        {aside === undefined ? null : <View>{aside}</View>}
      </View>
    );
  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={insets.top + BANNER}>
      <ScrollView
        style={styles.root}
        contentContainerStyle={[styles.body, { gap, paddingBottom: bottom }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        {...(onRefresh ? { refreshControl: <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.color.violet} /> } : {})}
      >
        {back ? (
          <View style={styles.backRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('UI_BACK')}
              hitSlop={4}
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              style={({ pressed }) => [styles.back, pressed ? styles.pressed : null]}
            >
              <Icon name="back" size={22} color={theme.color.ink} stroke={2.2} />
            </Pressable>
            {inline ? heading : null}
          </View>
        ) : null}
        {header}
        {inline && back ? null : heading}
        {children}
      </ScrollView>
      {footer ? <View style={[styles.footer, { paddingBottom: Math.max(24, insets.bottom + 8) }]}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.color.bg },
  body: { paddingHorizontal: theme.gutter, paddingTop: 16, width: '100%', maxWidth: theme.maxWidth, alignSelf: 'center', flexGrow: 1 },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  back: { width: 48, height: 48, borderRadius: 24, backgroundColor: theme.color.card, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexShrink: 1 },
  lower: { paddingTop: 8 },
  title: { flexShrink: 1 },
  inline: { fontSize: 24, lineHeight: 28, letterSpacing: -0.96 },
  footer: { paddingHorizontal: theme.gutter, paddingTop: 12, gap: 10, backgroundColor: theme.color.bg, width: '100%', maxWidth: theme.maxWidth, alignSelf: 'center' },
});
