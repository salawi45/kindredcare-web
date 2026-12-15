import type { ReactNode } from 'react'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'

interface ConfirmDialogProps {
  open: boolean
  /** Asked to close, by Cancel or Escape. */
  onCancel: () => void
  question: string
  /** What will happen. */
  consequence: string
  confirmLabel: string
  workingLabel: string
  working: boolean
  destructive?: boolean
  onConfirm: () => void
  /** What went wrong, if anything did. */
  children?: ReactNode
}

/** Asks before doing something. Stays open until the API has answered. */
export function ConfirmDialog({
  open,
  onCancel,
  question,
  consequence,
  confirmLabel,
  workingLabel,
  working,
  destructive = false,
  onConfirm,
  children,
}: ConfirmDialogProps) {
  function cancel() {
    if (!working) onCancel()
  }

  return (
    <AlertDialog open={open} onOpenChange={cancel}>
      <AlertDialogContent>
        <AlertDialogTitle>{question}</AlertDialogTitle>
        <AlertDialogDescription>{consequence}</AlertDialogDescription>
        {children}
        <AlertDialogFooter>
          <Button variant="outline" disabled={working} onClick={cancel}>
            Cancel
          </Button>
          <Button
            variant={destructive ? 'destructive' : 'default'}
            working={working && workingLabel}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
