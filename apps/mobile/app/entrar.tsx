import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { TwoCoinsArt } from '../components/Art';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Field } from '../components/Field';
import { Night } from '../components/Night';
import { Screen } from '../components/Screen';
import { Italic, Txt } from '../components/Txt';
import { signIn } from '../lib/session';
import { useRoom } from '../lib/room';
import { splitLast } from '../lib/text';
import { t } from '../lib/t';
import { useKeyboardOpen } from '../lib/use-keyboard';

export default function Entrar() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const { room } = useRoom();
  const [head, last] = splitLast(t('UI_SIGNIN_TITLE'));
  const size = Math.min(44, Math.round((44 * room) / 350));
  const ready = email.trim() !== '' && password !== '';

  // Con el teclado arriba el panel se encoge: los dos campos y el botón quedan a la vista.
  const typing = useKeyboardOpen();

  const submit = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setFailed(false);
    const ok = await signIn(email, password).catch(() => false);
    setPassword('');
    setBusy(false);
    // Al entrar, la guarda del navegador cambia de pantalla sola.
    setFailed(!ok);
  };

  return (
    <Screen footer={<Button label={t('UI_SIGNIN_SUBMIT')} disabled={!ready} busy={busy} onPress={() => void submit()} />}>
      <Night shape="tall" {...(typing ? {} : { art: <TwoCoinsArt /> })} style={typing ? styles.small : styles.head}>
        <Txt variant="button" color="onNight">
          {t('UI_APP_NAME')}
        </Txt>
        <Txt variant="title" color="onNight" maxFontSizeMultiplier={1.3} style={{ fontSize: size, lineHeight: size + 2, letterSpacing: -0.05 * size }}>
          {head}
          <Italic>{last}</Italic>
        </Txt>
        {typing ? null : <Txt color="onNightSoft">{t('UI_SIGNIN_BODY')}</Txt>}
      </Night>
      <Field
        label={t('UI_SIGNIN_EMAIL')}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        inputMode="email"
        textContentType="username"
      />
      <Field
        label={t('UI_SIGNIN_PASSWORD')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
      />
      {failed ? (
        <Card tone="warn">
          <Txt weight={500} color="warn" accessibilityRole="alert" accessibilityLiveRegion="polite">
            {t('UI_SIGNIN_FAILED')}
          </Txt>
        </Card>
      ) : null}
    </Screen>
  );
}
const styles = StyleSheet.create({ head: { minHeight: 330, paddingTop: 200, gap: 8, justifyContent: 'flex-end' }, small: { gap: 4, justifyContent: 'flex-end' } });
