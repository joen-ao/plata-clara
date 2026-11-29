import { useRouter, useSegments } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from '../lib/t';
import { theme } from '../lib/theme';
import { Icon } from './Icon';
import { Txt } from './Txt';

/** Alto de la franja de demo, que va encima de toda pantalla. */
const BANNER = 29;

interface Props {
  children?: ReactNode;
  title?: string;
  back?: boolean;
  /** A la derecha del título. */
  aside?: ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
}

export function Screen({ children, title, back = false, aside, header, footer, onRefresh, refreshing = false }: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // Dentro de las pestañas la barra ya respeta el borde inferior.
  const bottom = useSegments()[0] === '(tabs)' ? 0 : insets.bottom;
  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={insets.top + BANNER}>
      <ScrollView
        style={styles.root}
        contentContainerStyle={[styles.body, { paddingBottom: 32 + (footer ? 0 : bottom) }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        {...(onRefresh ? { refreshControl: <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.color.brand} /> } : {})}
      >
        {back ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('UI_BACK')}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            style={({ pressed }) => [styles.back, pressed ? styles.pressed : null]}
          >
            <Icon name="back" size={22} color={theme.color.ink} />
          </Pressable>
        ) : null}
        {header}
        {title === undefined ? null : (
          <View style={styles.titleRow}>
            <Txt variant="title" style={styles.title}>
              {title}
            </Txt>
            {aside}
          </View>
        )}
        {children}
      </ScrollView>
      {footer ? <View style={[styles.footer, { paddingBottom: 12 + bottom }]}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.color.bg },
  body: { padding: 20, gap: theme.space.md, width: '100%', maxWidth: theme.maxWidth, alignSelf: 'center', flexGrow: 1 },
  back: { width: theme.touch, height: theme.touch, borderRadius: 26, backgroundColor: theme.color.card, alignItems: 'center', justifyContent: 'center', boxShadow: theme.shadow },
  pressed: { opacity: 0.7 },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  title: { flexShrink: 1, flexGrow: 1 },
  footer: { paddingHorizontal: 20, paddingTop: 12, gap: 8, backgroundColor: theme.color.bg, borderTopWidth: 1, borderTopColor: theme.color.line, width: '100%', maxWidth: theme.maxWidth, alignSelf: 'center' },
});
