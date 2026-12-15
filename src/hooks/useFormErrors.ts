import { useCallback, useEffect, useRef, useState } from 'react'
import type { Failure, Violation } from '@/api/client'

interface FormErrors<Field extends string> {
  byField: Partial<Record<Field, string>>
  /** About the whole form, or about something the form has no field for. */
  general: string[]
  failure: Failure | null
}

const NO_ERRORS = { byField: {}, general: [], failure: null }

/** The errors of one form. `fields` lists the API's field names the form has. */
export function useFormErrors<Field extends string>(fields: readonly Field[]) {
  const formRef = useRef<HTMLFormElement>(null)
  const [errors, setErrors] = useState<FormErrors<Field>>(NO_ERRORS)

  useEffect(() => {
    const first = formRef.current?.querySelector<HTMLElement>(
      '[data-form-errors], [aria-invalid="true"]',
    )
    // A group of radio buttons takes the focus through the one that Tab would reach.
    const radio = first?.querySelector<HTMLElement>('[role="radio"][tabindex="0"]')
    const target = radio ?? first
    target?.focus()
  }, [errors])

  const clear = useCallback(() => setErrors(NO_ERRORS), [])

  const showViolations = useCallback(
    (violations: Violation[]) => {
      const byField: Partial<Record<Field, string>> = {}
      const general: string[] = []
      for (const { field, message } of violations) {
        const known = fields.find((name) => name === field)
        if (known === undefined) {
          general.push(message)
        } else {
          byField[known] = byField[known] ? `${byField[known]} ${message}` : message
        }
      }
      if (violations.length === 0) {
        general.push('This could not be saved. Check what you entered and try again.')
      }
      setErrors({ byField, general, failure: null })
    },
    [fields],
  )

  const showFailure = useCallback(
    (failure: Failure) => {
      if (failure.kind === 'invalid') {
        showViolations(failure.violations)
      } else {
        setErrors({ ...NO_ERRORS, failure })
      }
    },
    [showViolations],
  )

  return { formRef, ...errors, clear, showViolations, showFailure }
}
