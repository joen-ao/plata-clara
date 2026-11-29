import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Field } from '../components/Field';
import { LogoMark } from '../components/Logo';
import { Screen } from '../components/Screen';
import { Txt } from '../components/Txt';
import { signIn } from '../lib/session';
import { t } from '../lib/t';

export default function Entrar() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const ready = email.trim() !== '' && password !== '';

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
    <Screen>
      <View style={styles.head}>
        <LogoMark size={72} />
        <Txt variant="title">{t('UI_SIGNIN_TITLE')}</Txt>
        <Txt color="soft">{t('UI_SIGNIN_BODY')}</Txt>
      </View>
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
          <Txt color="warn" accessibilityRole="alert" accessibilityLiveRegion="polite">
            {t('UI_SIGNIN_FAILED')}
          </Txt>
        </Card>
      ) : null}
      <Button label={t('UI_SIGNIN_SUBMIT')} disabled={!ready} busy={busy} onPress={() => void submit()} />
    </Screen>
  );
}
const styles = StyleSheet.create({ head: { gap: 10, paddingTop: 56, paddingBottom: 12 } });
