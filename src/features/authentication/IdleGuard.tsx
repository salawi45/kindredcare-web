import { useEffect, useState } from 'react'
import type { Failure, Result } from '@/api/client'
import { FailureNotice } from '@/components/FailureNotice'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { ASK_AFTER_MS, SIGN_OUT_AFTER_MS } from '@/features/authentication/idleLimits'
import type { SessionScope } from '@/features/authentication/SessionScope'
import { useSubmit } from '@/hooks/useSubmit'

const CHECK_EVERY_MS = 1000

interface IdleGuardProps {
  scope: SessionScope
  staySignedIn: () => Promise<Result<unknown>>
  onExpired: () => void
}

/** Asks whether someone is still there, then clears the screen (D-043, D-051). */
export function IdleGuard({ scope, staySignedIn, onExpired }: IdleGuardProps) {
  const [asking, setAsking] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)
  const [working, submit] = useSubmit()

  useEffect(() => {
    // Compares clock times on every check: a sleeping tablet pauses timers, so counting
    // them would keep data on the screen for as long as it slept.
    function check() {
      const idleFor = Date.now() - scope.lastAnsweredAt
      if (idleFor >= SIGN_OUT_AFTER_MS) {
        onExpired()
      } else {
        setAsking(idleFor >= ASK_AFTER_MS)
      }
    }

    const interval = setInterval(check, CHECK_EVERY_MS)
    document.addEventListener('visibilitychange', check)
    window.addEventListener('pageshow', check)
    window.addEventListener('focus', check)

    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('pageshow', check)
      window.removeEventListener('focus', check)
    }
  }, [scope, onExpired])

  function stay() {
    setFailure(null)
    void submit(staySignedIn, (result) => {
      if (result.ok) {
        setAsking(false)
      } else {
        setFailure(result.failure)
      }
    })
  }

  return (
    // Escape does nothing: closing the question without an answer would be misleading.
    <AlertDialog open={asking}>
      <AlertDialogContent>
        <AlertDialogTitle>Are you still there?</AlertDialogTitle>
        <AlertDialogDescription>
          To protect the information on this screen, you will be signed out soon.
        </AlertDialogDescription>
        {failure && <FailureNotice failure={failure} onRetry={stay} />}
        <AlertDialogFooter>
          <Button onClick={stay} working={working && 'One moment…'}>
            Stay signed in
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
