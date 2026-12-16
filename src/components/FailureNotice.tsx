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

/** Shows the API's own messages when it gave any, one per line, and else a fixed sentence. */
export function FailureNotice({ failure, onRetry, messages }: FailureNoticeProps) {
  const canRetry = failure.kind === 'no-connection' || failure.kind === 'unexpected'
  const lines =
    failure.kind === 'invalid' && failure.violations.length > 0
      ? failure.violations.map(({ message }) => message)
      : [messages?.[failure.kind] ?? MESSAGES[failure.kind]]

  return (
    <ErrorNotice>
      {lines.map((line, index) => (
        // By position: two fields can have the same message.
        <p key={index}>{line}</p>
      ))}
      {canRetry && (
        <Button variant="outline" className="mt-3" onClick={onRetry}>
          Try again
        </Button>
      )}
    </ErrorNotice>
  )
}
