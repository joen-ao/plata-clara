import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useCallback, useEffect, useRef, useState } from 'react';

const LANG = 'es-CO';
const FALLBACK_LANGS = ['es-CO', 'es-MX', 'es-419', 'es-US', 'es-ES'];

/** El audio nunca sale del celular: sin reconocimiento en el dispositivo se ofrece escribir. */
const onDevice = (): boolean => {
  try {
    return ExpoSpeechRecognitionModule.isRecognitionAvailable() && ExpoSpeechRecognitionModule.supportsOnDeviceRecognition();
  } catch {
    return false;
  }
};

const pickLang = async (): Promise<string> => {
  try {
    const { installedLocales } = await ExpoSpeechRecognitionModule.getSupportedLocales({});
    return FALLBACK_LANGS.find((l) => installedLocales.includes(l)) ?? LANG;
  } catch {
    return LANG;
  }
};

export interface Dictation {
  listening: boolean;
  unavailable: boolean;
  start: () => Promise<void>;
  stop: () => void;
}

export const useDictation = (onText: (text: string) => void): Dictation => {
  const [listening, setListening] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const said = useRef('');

  useSpeechRecognitionEvent('result', (e) => {
    const part = e.results[0]?.transcript ?? '';
    if (part === '') return;
    // Tras una pausa el reconocedor empieza un tramo nuevo: se suma a lo ya dicho.
    const text = `${said.current} ${part}`.trim();
    onText(text);
    if (e.isFinal) said.current = text;
  });
  useSpeechRecognitionEvent('end', () => setListening(false));
  useSpeechRecognitionEvent('error', (e) => {
    setListening(false);
    if (e.error !== 'aborted' && e.error !== 'no-speech') setUnavailable(true);
  });

  const start = useCallback(async () => {
    if (!onDevice()) return setUnavailable(true);
    try {
      const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permission.granted) return setUnavailable(true);
      setUnavailable(false);
      said.current = '';
      ExpoSpeechRecognitionModule.start({ lang: await pickLang(), interimResults: true, continuous: true, addsPunctuation: false, requiresOnDeviceRecognition: true });
      setListening(true);
    } catch {
      setListening(false);
      setUnavailable(true);
    }
  }, []);
  const stop = useCallback(() => {
    try {
      ExpoSpeechRecognitionModule.stop();
    } catch {
      setListening(false);
    }
  }, []);
  useEffect(
    () => () => {
      try {
        ExpoSpeechRecognitionModule.abort();
      } catch {
        // Nada que detener.
      }
    },
    [],
  );

  return { listening, unavailable, start, stop };
};
