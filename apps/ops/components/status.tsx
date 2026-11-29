import type { CaseDecision, CaseStatus } from '@plata-clara/core';
import { caseStatusLabel } from '@/lib/copy';
import { Badge, type Tone } from './ui';

const TONE: Record<CaseStatus, Tone> = { open: 'info', waiting_user: 'warn', escalated: 'ai', closed: 'neutral' };

export function CaseStatusBadge({ status, decision }: { status: CaseStatus; decision: CaseDecision | null }) {
  const tone = status === 'closed' ? (decision === 'approved' ? 'accent' : 'danger') : TONE[status];
  return <Badge tone={tone}>{caseStatusLabel(status, decision)}</Badge>;
}
