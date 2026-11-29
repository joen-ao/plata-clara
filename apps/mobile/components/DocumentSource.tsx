import { useState, type ReactNode } from 'react';
import { errorIdOf, type ErrorId } from '../lib/api-client';
import { pick, type PickedFile, type PickResult, type PickSource } from '../lib/documents';
import { t } from '../lib/t';
import { Button } from './Button';
import { Card } from './Card';
import { ErrorNote, Working } from './States';
import { Txt } from './Txt';

interface Props {
  /** Sube y lee el documento; debe lanzar si falla. */
  process: (file: PickedFile, onStage: (label: string) => void) => Promise<void>;
  /** Se oculta mientras se lee el documento. */
  intro?: ReactNode;
  extra?: { label: string; load: () => Promise<PickResult> } | null;
}
const NOTE = { denied: 'UI_DOC_PERMISSION', format: 'UI_DOC_FORMAT', too_big: 'UI_DOC_TOO_BIG' } as const;

/** Captura compartida por el expediente y la retención. */
export function DocumentSource({ process, intro = null, extra = null }: Props) {
  const [stage, setStage] = useState<string | null>(null);
  const [note, setNote] = useState<keyof typeof NOTE | null>(null);
  const [failed, setFailed] = useState<{ file: PickedFile; error: ErrorId } | null>(null);
  const [error, setError] = useState<ErrorId | null>(null);

  const run = async (file: PickedFile) => {
    setFailed(null);
    setStage(t('UI_DOC_UPLOADING'));
    try {
      await process(file, setStage);
    } catch (e) {
      setFailed({ file, error: errorIdOf(e) });
    } finally {
      setStage(null);
    }
  };
  const choose = async (load: () => Promise<PickResult>) => {
    setNote(null);
    setError(null);
    setFailed(null);
    try {
      const res = await load();
      if (res.status === 'picked') await run(res.file);
      else if (res.status !== 'cancelled') setNote(res.status);
    } catch (e) {
      setError(errorIdOf(e));
    }
  };
  const from = (source: PickSource) => () => void choose(() => pick(source));

  if (stage !== null) return <Working label={stage} art="document" />;
  return (
    <>
      {intro}
      {note ? (
        <Card tone="warn">
          <Txt weight={500} color="warn">
            {t(NOTE[note])}
          </Txt>
        </Card>
      ) : null}
      {error ? <ErrorNote id={error} /> : null}
      {failed ? (
        <Card>
          <ErrorNote id={failed.error} />
          <Button label={t('UI_RETRY')} onPress={() => void run(failed.file)} />
        </Card>
      ) : null}
      <Button label={t('UI_DOC_CAMERA')} icon="camera" onPress={from('camera')} />
      <Button label={t('UI_DOC_GALLERY')} icon="image" tone="secondary" onPress={from('gallery')} />
      <Button label={t('UI_DOC_FILE')} icon="file" tone="secondary" onPress={from('file')} />
      {extra ? <Button label={extra.label} tone="ghost" onPress={() => void choose(extra.load)} /> : null}
    </>
  );
}
