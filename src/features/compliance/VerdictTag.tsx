import type { InspectionVerdict } from '@/api/planned'
import { Tag } from '@/components/Tag'
import { verdictText } from '@/features/compliance/words'

const TONES = { passed: 'done', points_to_fix: 'strong', failed: 'alert' } as const

export function VerdictTag({ verdict }: { verdict: InspectionVerdict | null }) {
  return <Tag tone={verdict ? TONES[verdict] : 'neutral'}>{verdictText(verdict)}</Tag>
}
