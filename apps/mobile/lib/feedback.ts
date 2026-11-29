import { renderMessage } from '@plata-clara/core';
import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const native = Platform.OS !== 'web';

if (native) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

export const askNotificationPermission = async (): Promise<void> => {
  if (!native) return;
  try {
    const current = await Notifications.getPermissionsAsync();
    if (!current.granted && current.canAskAgain) await Notifications.requestPermissionsAsync();
  } catch {
    // Sin permiso la app funciona igual: la bandeja es la fuente de verdad.
  }
};

let last = 0;
/** Siempre el texto genérico: la pantalla bloqueada nunca muestra montos ni que hubo una retención. */
export const notifyGeneric = async (): Promise<void> => {
  if (!native || Date.now() - last < 8_000) return;
  last = Date.now();
  try {
    await Notifications.scheduleNotificationAsync({
      content: { body: renderMessage('MSG_PUSH_GENERIC', {}, { channel: 'push' }), sound: true },
      trigger: null,
    });
  } catch {
    // Respaldo del push: si falla, la pantalla ya se actualizó.
  }
};

export const hapticSuccess = async (): Promise<void> => {
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    // Dispositivo sin vibración.
  }
};
