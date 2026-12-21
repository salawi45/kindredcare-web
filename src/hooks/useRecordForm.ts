import { useState, type FormEvent, type RefObject } from 'react'
import type { Failure, Result, Violation } from '@/api/client'
import { useFormErrors } from '@/hooks/useFormErrors'
import { useSubmit } from '@/hooks/useSubmit'

interface Options<Draft, Answer> {
  /** What is in the form when it opens. Its keys are the API's field names. */
  initial: Draft
  /** Only what the form can tell without the API, such as what is missing. */
  check?: (draft: Draft) => Violation[]
  send: (draft: Draft) => Promise<Result<Answer>>
  /** Return 'staying' when the form stays on the screen for another entry. */
  onSaved: (answer: Answer) => void | 'staying'
}

export interface RecordFormState<Draft> {
  draft: Draft
  set: <Name extends keyof Draft>(name: Name, value: Draft[Name]) => void
  errors: Partial<Record<keyof Draft & string, string>>
  general: string[]
  failure: Failure | null
  working: boolean
  save: () => void
  onSubmit: (event: FormEvent) => void
  formRef: RefObject<HTMLFormElement | null>
}

/** What every form that adds or changes one record has in common. */
export function useRecordForm<Draft extends object, Answer>({
  initial,
  check,
  send,
  onSaved,
}: Options<Draft, Answer>): RecordFormState<Draft> {
  const [draft, setDraft] = useState(initial)
  const [fields] = useState(() => Object.keys(initial) as (keyof Draft & string)[])
  const { formRef, byField, general, failure, clear, showViolations, showFailure } =
    useFormErrors(fields)
  const [working, submit] = useSubmit()

  function save() {
    const problems = check?.(draft) ?? []
    if (problems.length > 0) {
      showViolations(problems)
      return
    }

    clear()
    void submit(
      () => send(draft),
      (result) => {
        if (!result.ok) {
          showFailure(result.failure)
          return
        }
        if (onSaved(result.data) !== 'staying') return 'leaving'
        setDraft(initial)
      },
    )
  }

  return {
    draft,
    set: (name, value) => setDraft((current) => ({ ...current, [name]: value })),
    errors: byField,
    general,
    failure,
    working,
    save,
    onSubmit: (event) => {
      event.preventDefault()
      // Enter in a field also submits, and must not change anything while working.
      if (!working) save()
    },
    formRef,
  }
}

/** The violations for whatever is still empty: one line per field and its message. */
export function missing<Draft extends object>(
  draft: Draft,
  messages: Partial<Record<keyof Draft & string, string>>,
): Violation[] {
  const problems: Violation[] = []
  for (const [field, message] of Object.entries(messages) as [keyof Draft & string, string][]) {
    const value = draft[field]
    const empty =
      value === null ||
      (typeof value === 'string' && value.trim() === '') ||
      (Array.isArray(value) && value.length === 0)
    if (empty) problems.push({ field, message })
  }

  return problems
}
