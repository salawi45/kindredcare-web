import { useState } from 'react'
import type { ApiRequest, Failure } from '@/api/client'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { FailureNotice } from '@/components/FailureNotice'
import { FormField } from '@/components/FormField'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { useSession } from '@/hooks/useSession'
import { useSubmit } from '@/hooks/useSubmit'

interface ConfirmActionProps<Answer> {
  label: string
  /** What the button acts on, for screen readers, when several rows have the same button. */
  about?: string
  question: string
  consequence: string
  confirmLabel?: string
  workingLabel?: string
  destructive?: boolean
  /** Reasons to choose from. The first one is chosen at the start. */
  reasons?: readonly { value: string; label: string }[]
  request: (reason: string) => ApiRequest<Answer>
  /** Return 'leaving' when the screen goes away. */
  onDone: (answer: Answer) => void | 'leaving'
}

/** A button that asks first, then does one thing. */
export function ConfirmAction<Answer>({
  label,
  about,
  question,
  consequence,
  confirmLabel = label,
  workingLabel = 'Saving…',
  destructive = false,
  reasons = [],
  request,
  onDone,
}: ConfirmActionProps<Answer>) {
  const { call } = useSession()
  const [asking, setAsking] = useState(false)
  const [reason, setReason] = useState(reasons[0]?.value ?? '')
  const [failure, setFailure] = useState<Failure | null>(null)
  const [working, submit] = useSubmit()

  function confirm() {
    setFailure(null)
    void submit(
      () => call(request(reason)),
      (result) => {
        if (!result.ok) {
          setFailure(result.failure)
          return
        }
        setAsking(false)
        return onDone(result.data)
      },
    )
  }

  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          setFailure(null)
          setAsking(true)
        }}
      >
        {/* The space stays outside the hidden part, or it is lost from the name. */}
        {about ? `${label} ` : label}
        {about && <span className="sr-only">{about}</span>}
      </Button>
      <ConfirmDialog
        open={asking}
        onCancel={() => setAsking(false)}
        question={question}
        consequence={consequence}
        confirmLabel={confirmLabel}
        workingLabel={workingLabel}
        working={working}
        destructive={destructive}
        onConfirm={confirm}
      >
        {reasons.length > 0 && (
          <FormField label="Reason">
            {(control) => (
              <NativeSelect
                {...control}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              >
                {reasons.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </NativeSelect>
            )}
          </FormField>
        )}
        {failure && <FailureNotice failure={failure} onRetry={confirm} />}
      </ConfirmDialog>
    </>
  )
}
