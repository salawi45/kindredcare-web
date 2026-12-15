import { useState } from 'react'
import type { Failure } from '@/api/client'
import { updateFacility, type Facility } from '@/api/facilities'
import { FailureNotice } from '@/components/FailureNotice'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { LOCATION_MESSAGES } from '@/features/facilities/messages'
import { useSession } from '@/hooks/useSession'
import { useSubmit } from '@/hooks/useSubmit'

interface ActivationButtonProps {
  facility: Facility
  /** Receives the location as the API answered it. */
  onChanged: (facility: Facility) => void
}

/** Deactivates after a question, or reactivates at once. */
export function ActivationButton({ facility, onChanged }: ActivationButtonProps) {
  const { call } = useSession()
  const [confirming, setConfirming] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const [working, submit] = useSubmit()

  function setActive(active: boolean) {
    setFailure(null)
    void submit(
      () => call(updateFacility(facility.id, { active })),
      (result) => {
        if (result.ok) {
          setConfirming(false)
          setAnnouncement(`${result.data.name} is now ${result.data.active ? 'active' : 'inactive'}.`)
          onChanged(result.data)
        } else {
          setFailure(result.failure)
        }
      },
    )
  }

  function ask(open: boolean) {
    if (working) return
    setFailure(null)
    setConfirming(open)
  }

  const failureNotice = failure && (
    <FailureNotice
      failure={failure}
      onRetry={() => setActive(!facility.active)}
      messages={LOCATION_MESSAGES}
    />
  )

  return (
    <div className="space-y-3">
      <Button
        variant="outline"
        working={working && !facility.active && 'Reactivating…'}
        onClick={() => (facility.active ? ask(true) : setActive(true))}
      >
        {facility.active ? 'Deactivate' : 'Reactivate'}
      </Button>
      {!confirming && failureNotice}
      <p role="status" className="sr-only">
        {announcement}
      </p>
      <AlertDialog open={confirming} onOpenChange={ask}>
        <AlertDialogContent>
          <AlertDialogTitle>Deactivate {facility.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            It stays in the list and its history is kept.
          </AlertDialogDescription>
          {failureNotice}
          <AlertDialogFooter>
            <Button variant="outline" disabled={working} onClick={() => ask(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              working={working && 'Deactivating…'}
              onClick={() => setActive(false)}
            >
              Deactivate
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
