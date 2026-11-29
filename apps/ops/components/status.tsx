import type { CaseDecision, CaseStatus } from '@plata-clara/core';
import { caseStatusLabel } from '@/lib/copy';
import { Badge, type Tone } from './ui';

const TONE: Record<CaseStatus, Tone> = { open: 'accent', waiting_user: 'warn', escalated: 'solid', closed: 'neutral' };

export function CaseStatusBadge({ status, decision }: { status: CaseStatus; decision: CaseDecision | null }) {
  const tone = status === 'closed' ? (decision === 'approved' ? 'neutral' : 'danger') : TONE[status];
  return <Badge tone={tone}>{caseStatusLabel(status, decision)}</Badge>;
}
