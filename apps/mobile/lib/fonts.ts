import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_600SemiBold_Italic } from '@expo-google-fonts/inter/600SemiBold_Italic';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { useFonts } from 'expo-font';
import { useEffect, useRef, useState } from 'react';
import { FACES, setInter } from './face';

const WAIT_MS = 3_000;

/** `true` cuando se puede pintar: con Inter o, si falla o tarda, con la letra del sistema. Nunca bloquea la app. */
export const useFontsReady = (): boolean => {
  const [loaded, error] = useFonts({
    [FACES[400]]: Inter_400Regular,
    [FACES[500]]: Inter_500Medium,
    [FACES[600]]: Inter_600SemiBold,
    [FACES[700]]: Inter_700Bold,
    [FACES.italic]: Inter_600SemiBold_Italic,
  });
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), WAIT_MS);
    return () => clearTimeout(timer);
  }, []);
  // Lo que se decida al pintar se queda: nada cambia de letra a mitad de camino.
  const settled = useRef<boolean | null>(null);
  if (settled.current === null && (loaded || error !== null || late)) {
    settled.current = loaded;
    setInter(loaded);
  }
  return settled.current !== null;
};
