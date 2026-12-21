import type { ComplaintStep } from '@/api/planned'
import { StateTag } from '@/components/StateTag'

/** The state of a step of a complaint. Without one, all of them are done. */
export function StepTag({ step, today }: { step?: ComplaintStep; today: string }) {
  const done = step === undefined || step.doneOn !== null

  return <StateTag state={done ? 'done' : step.dueOn < today ? 'overdue' : 'due'} />
}
