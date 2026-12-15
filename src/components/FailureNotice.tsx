import type { Failure } from '@/api/client'
import { ErrorNotice } from '@/components/Notice'
import { Button } from '@/components/ui/button'

const MESSAGES: Record<Failure['kind'], string> = {
  'no-connection': "Can't reach KindredCare. Check the connection and try again.",
  unexpected: 'Something went wrong. Please try again.',
  forbidden: "You don't have access to this page.",
  'not-found': 'This page was not found.',
  invalid: 'This could not be saved. Check what you entered and try again.',
}

interface FailureNoticeProps {
  failure: Failure
  onRetry: () => void
  /** Wording for this screen, where the general one does not fit. */
  messages?: Partial<Record<Failure['kind'], string>>
}

export function FailureNotice({ failure, onRetry, messages }: FailureNoticeProps) {
  const canRetry = failure.kind === 'no-connection' || failure.kind === 'unexpected'

  return (
    <ErrorNotice>
      <p>{messages?.[failure.kind] ?? MESSAGES[failure.kind]}</p>
      {canRetry && (
        <Button variant="outline" className="mt-3" onClick={onRetry}>
          Try again
        </Button>
      )}
    </ErrorNotice>
  )
}
