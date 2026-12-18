import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import type { Violation } from '@/api/client'
import type { Facility } from '@/api/facilities'
import { createShift, updateShift, type Shift, type ShiftChanges } from '@/api/shifts'
import { FailureNotice } from '@/components/FailureNotice'
import { FormField } from '@/components/FormField'
import { FormErrors } from '@/components/Notice'
import { Button, buttonVariants } from '@/components/ui/button'
import { formCardClassName } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { LOCATION_MESSAGES, SHIFT_MESSAGES } from '@/features/facilities/messages'
import { hoursOf } from '@/features/facilities/shifts/hours'
import { useFormErrors } from '@/hooks/useFormErrors'
import { useSession } from '@/hooks/useSession'
import { useSubmit } from '@/hooks/useSubmit'
import { cn } from '@/lib/utils'

const FIELDS = ['name', 'startsAt', 'endsAt', 'peopleNeeded'] as const

/** The contract's limits. */
const MIN_PEOPLE = 1
const MAX_PEOPLE = 20
const DEFAULT_PEOPLE = 2

/** What is in the form: text, as typed. */
type Draft = Record<(typeof FIELDS)[number], string>

interface ShiftFormProps {
  facility: Facility
  /** The shift to edit. Without it, the form adds one. */
  shift?: Shift
}

/** Adds a shift, or edits `shift`: its name and people needed, never its hours (D-060). */
export function ShiftForm({ facility, shift }: ShiftFormProps) {
  const { call } = useSession()
  const navigate = useNavigate()
  const [draft, setDraft] = useState<Draft>(() => ({
    name: shift?.name ?? '',
    startsAt: '',
    endsAt: '',
    peopleNeeded: String(shift?.peopleNeeded ?? DEFAULT_PEOPLE),
  }))
  const { formRef, byField, general, failure, clear, showViolations, showFailure } =
    useFormErrors(FIELDS)
  const [working, submit] = useSubmit()
  const backTo = `/locations/${facility.id}`

  function field(name: keyof Draft) {
    return {
      name,
      value: draft[name],
      onChange: (event: { target: { value: string } }) => {
        const { value } = event.target
        setDraft((current) => ({ ...current, [name]: value }))
      },
    }
  }

  function save() {
    const problems = problemsIn(draft, shift === undefined)
    if (problems.length > 0) {
      showViolations(problems)
      return
    }

    clear()
    const name = draft.name
    const peopleNeeded = Number(draft.peopleNeeded)
    const changes = shift && changesBetween(shift, { name, peopleNeeded })
    if (changes && Object.keys(changes).length === 0) {
      void navigate(backTo, { replace: true })
      return
    }

    void submit(
      () =>
        call(
          shift && changes
            ? updateShift(facility.id, shift.id, changes)
            : createShift(facility.id, {
                name,
                startsAt: clockOf(draft.startsAt),
                endsAt: clockOf(draft.endsAt),
                peopleNeeded,
              }),
        ),
      (result) => {
        if (result.ok) {
          void navigate(backTo, { replace: true })
          return 'leaving'
        }
        showFailure(result.failure)
      },
    )
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    // Enter in a field also submits, and must not change anything while working.
    if (!working) save()
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className={cn(formCardClassName, 'max-w-2xl')}>
      <FormErrors messages={general} />
      <FormField label="Name" error={byField.name}>
        {(control) => <Input {...control} {...field('name')} autoComplete="off" />}
      </FormField>
      {shift ? (
        <div className="space-y-2">
          <p className="font-semibold">Hours</p>
          <p>{hoursOf(shift)}</p>
          <p className="text-muted-foreground">
            The hours of a shift can't change. To change them, retire this shift and add a new
            one.
          </p>
        </div>
      ) : (
        <>
          <FormField
            label="Starts at"
            hint="Local time at the location. The hours can't change once the shift is added."
            error={byField.startsAt}
          >
            {(control) => (
              <Input {...control} {...field('startsAt')} type="time" className="max-w-60" />
            )}
          </FormField>
          <FormField
            label="Ends at"
            hint="Earlier than the start means the shift ends the next day."
            error={byField.endsAt}
          >
            {(control) => (
              <Input {...control} {...field('endsAt')} type="time" className="max-w-60" />
            )}
          </FormField>
        </>
      )}
      <FormField label="People needed" hint="From 1 to 20." error={byField.peopleNeeded}>
        {(control) => (
          <Input
            {...control}
            {...field('peopleNeeded')}
            inputMode="numeric"
            autoComplete="off"
            className="max-w-40"
          />
        )}
      </FormField>
      {failure && (
        <FailureNotice
          failure={failure}
          onRetry={save}
          messages={shift ? SHIFT_MESSAGES : LOCATION_MESSAGES}
        />
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" working={working && 'Saving…'}>
          Save
        </Button>
        <Link to={backTo} replace className={buttonVariants({ variant: 'outline' })}>
          Cancel
        </Link>
      </div>
    </form>
  )
}

/** Only what the form can tell without the API. The hours are asked for only when adding. */
function problemsIn(draft: Draft, adding: boolean): Violation[] {
  const problems: Violation[] = []
  if (draft.name.trim() === '') {
    problems.push({ field: 'name', message: 'Enter a name.' })
  }
  if (adding && clockOf(draft.startsAt) === '') {
    problems.push({ field: 'startsAt', message: 'Enter the time the shift starts.' })
  }
  if (adding && clockOf(draft.endsAt) === '') {
    problems.push({ field: 'endsAt', message: 'Enter the time the shift ends.' })
  }
  const people = draft.peopleNeeded.trim()
  if (!/^\d+$/.test(people) || Number(people) < MIN_PEOPLE || Number(people) > MAX_PEOPLE) {
    problems.push({
      field: 'peopleNeeded',
      message: `Enter the number of people needed, from ${MIN_PEOPLE} to ${MAX_PEOPLE}.`,
    })
  }

  return problems
}

/**
 * A time input's value as the API takes it, HH:MM. Browsers give HH:MM, or HH:MM:SS when
 * seconds are shown; an empty or partial time gives nothing.
 */
function clockOf(value: string): string {
  return /^\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(value) ? value.slice(0, 5) : ''
}

function changesBetween(
  shift: Shift,
  values: { name: string; peopleNeeded: number },
): ShiftChanges {
  const changes: ShiftChanges = {}
  if (values.name !== shift.name) changes.name = values.name
  if (values.peopleNeeded !== shift.peopleNeeded) changes.peopleNeeded = values.peopleNeeded

  return changes
}
