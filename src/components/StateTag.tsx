import type { ObligationState } from '@/api/planned'
import { Tag } from '@/components/Tag'
import { STATE_LABELS } from '@/lib/obligations'

const TONES = { overdue: 'alert', due: 'strong', upcoming: 'neutral', done: 'done' } as const

/** Where an entry stands. It says a date has passed, never that someone is at fault (D-032). */
export function StateTag({ state }: { state: ObligationState }) {
  return <Tag tone={TONES[state]}>{STATE_LABELS[state]}</Tag>
}
