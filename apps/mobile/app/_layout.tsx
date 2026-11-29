import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DemoBanner } from '../components/DemoBanner';
import { Screen } from '../components/Screen';
import { ErrorState, Skeleton } from '../components/States';
import { isDemo } from '../lib/env';
import { useFontsReady } from '../lib/fonts';
import { LiveProvider } from '../lib/live';
import { SessionProvider, useSession } from '../lib/session';
import { theme } from '../lib/theme';

/** Reemplaza la pantalla de error de Expo Router, que trae textos propios. */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <SafeAreaProvider>
      <DemoBanner />
      <Screen>
        <ErrorState id="MSG_GENERIC_ERROR" onRetry={() => void retry()} />
      </Screen>
    </SafeAreaProvider>
  );
}

function Navigator() {
  const { ready, userId } = useSession();
  if (!ready)
    return (
      <Screen>
        <Skeleton />
      </Screen>
    );
  const signedIn = userId !== null;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.color.bg } }}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="avisos/pagador/[movementId]" />
        <Stack.Screen name="retencion/[holdId]/index" />
        <Stack.Screen name="retencion/[holdId]/subir" />
        <Stack.Screen name="retencion/[holdId]/revisar" />
        <Stack.Screen name="retencion/[holdId]/enviado" options={{ gestureEnabled: false }} />
        <Stack.Screen name="enviar/index" />
        <Stack.Screen name="enviar/cotizacion" />
        <Stack.Screen name="enviar/listo" options={{ gestureEnabled: false }} />
        <Stack.Screen name="enviar/tarjeta" />
        <Stack.Protected guard={isDemo}>
          <Stack.Screen name="demo" />
        </Stack.Protected>
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="entrar" />
      </Stack.Protected>
    </Stack>
  );
}

/** Mientras carga la letra se ve la misma noche del arranque. */
export default function RootLayout() {
  const ready = useFontsReady();
  if (!ready) return <View style={{ flex: 1, backgroundColor: theme.color.night }} />;
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <SessionProvider>
        <LiveProvider>
          <View style={{ flex: 1, backgroundColor: theme.color.bg }}>
            <DemoBanner />
            <Navigator />
          </View>
        </LiveProvider>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
