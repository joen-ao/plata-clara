import { useRouter } from 'expo-router';
import type { IconName } from '../../../components/Icon';
import { Row } from '../../../components/Row';
import { Screen } from '../../../components/Screen';
import { drafts, type IncomeDraft } from '../../../lib/drafts';
import { typeHint, typeLabel } from '../../../lib/labels';
import { t } from '../../../lib/t';

const TYPES: readonly { type: IncomeDraft['type']; icon: IconName }[] = [
  { type: 'client', icon: 'doc' },
  { type: 'family', icon: 'person' },
  { type: 'sale', icon: 'bag' },
  { type: 'salary', icon: 'briefcase' },
];

export default function Nuevo() {
  const router = useRouter();
  return (
    <Screen title={t('MSG_FILE_TYPE_PICK')} back>
      {TYPES.map(({ type, icon }) => (
        <Row
          key={type}
          look="card"
          icon={icon}
          title={typeLabel(type)}
          subtitle={typeHint(type)}
          onPress={() => {
            drafts.income = { type, messageId: 'MSG_FILE_REVIEW' };
            router.push(type === 'family' ? '/expediente/voz' : '/expediente/documento');
          }}
        />
      ))}
    </Screen>
  );
}
