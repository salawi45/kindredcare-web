import { useState } from 'react'
import type { ApiRequest, Failure } from '@/api/client'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { FailureNotice } from '@/components/FailureNotice'
import { Button } from '@/components/ui/button'
import { useSession } from '@/hooks/useSession'
import { useSubmit } from '@/hooks/useSubmit'

interface RetireButtonProps {
  /** The room or shift, as the API answered. */
  item: { name: string; active: boolean }
  /** The request that sets `active`. */
  request: (active: boolean) => ApiRequest<unknown>
  /** Failure wording for this kind of item. */
  messages: Partial<Record<Failure['kind'], string>>
  /** Called once the API has accepted the change. */
  onChanged: () => void
}

/**
 * Retires a room or a shift after a question, or reactivates it at once. Nothing is ever
 * deleted (D-060). A reactivation the API refuses, because the name is taken again, shows
 * the API's message.
 */
export function RetireButton({ item, request, messages, onChanged }: RetireButtonProps) {
  const { call } = useSession()
  const [confirming, setConfirming] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)
  const [working, submit] = useSubmit()

  function setActive(active: boolean) {
    setFailure(null)
    void submit(
      () => call(request(active)),
      (result) => {
        if (result.ok) {
          onChanged()
          return 'leaving'
        }
        setFailure(result.failure)
      },
    )
  }

  function ask(open: boolean) {
    if (working) return
    setFailure(null)
    setConfirming(open)
  }

  const failureNotice = failure && (
    <FailureNotice failure={failure} onRetry={() => setActive(!item.active)} messages={messages} />
  )

  return (
    <div className="space-y-3">
      <Button
        variant="outline"
        working={working && !item.active && 'Reactivating…'}
        onClick={() => (item.active ? ask(true) : setActive(true))}
      >
        {item.active ? 'Retire' : 'Reactivate'}
      </Button>
      {!confirming && failureNotice}
      <ConfirmDialog
        open={confirming}
        onCancel={() => ask(false)}
        question={`Retire ${item.name}?`}
        consequence="It stays in the list with its history, and its name can be used again."
        confirmLabel="Retire"
        workingLabel="Retiring…"
        working={working}
        destructive
        onConfirm={() => setActive(false)}
      >
        {failureNotice}
      </ConfirmDialog>
    </div>
  )
}
