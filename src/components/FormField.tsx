import { useId, type ReactNode } from 'react'
import { Label } from '@/components/ui/label'

interface ControlProps {
  id: string
  'aria-invalid'?: true
  'aria-describedby'?: string
  'aria-labelledby'?: string
}

interface FormFieldProps {
  label: string
  hint?: string
  error?: string
  /** Under the field instead of above it: something to know while typing. */
  note?: string
  /** For several controls that answer one question, such as radio cards. */
  group?: boolean
  /** Renders the input, with the attributes that tie it to its label, hint and error. */
  children: (control: ControlProps) => ReactNode
}

export function FormField({
  label,
  hint,
  error,
  note,
  group = false,
  children,
}: FormFieldProps) {
  const id = useId()
  const labelId = `${id}-label`
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const noteId = `${id}-note`
  const describedBy = [error && errorId, hint && hintId, note && noteId].filter(Boolean).join(' ')

  return (
    <div className="space-y-2">
      {group ? (
        <p id={labelId} className="font-semibold">
          {label}
        </p>
      ) : (
        <Label htmlFor={id}>{label}</Label>
      )}
      {hint && (
        <p id={hintId} className="text-muted-foreground">
          {hint}
        </p>
      )}
      {children({
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy || undefined,
        'aria-labelledby': group ? labelId : undefined,
      })}
      {error && (
        <p id={errorId} className="font-medium text-destructive">
          {error}
        </p>
      )}
      {note && (
        <p id={noteId} className="text-muted-foreground">
          {note}
        </p>
      )}
    </div>
  )
}
