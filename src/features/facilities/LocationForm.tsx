import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import type { Violation } from '@/api/client'
import {
  createFacility,
  updateFacility,
  type Facility,
  type FacilityChanges,
  type NewFacility,
} from '@/api/facilities'
import { FailureNotice } from '@/components/FailureNotice'
import { FormField } from '@/components/FormField'
import { FormErrors } from '@/components/Notice'
import { Button, buttonVariants } from '@/components/ui/button'
import { formCardClassName } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { LOCATION_MESSAGES } from '@/features/facilities/messages'
import { otherZones, timeZoneLabel, usZones } from '@/features/facilities/timeZones'
import { useFormErrors } from '@/hooks/useFormErrors'
import { useSession } from '@/hooks/useSession'
import { useSubmit } from '@/hooks/useSubmit'
import { cn } from '@/lib/utils'

const FIELDS = ['name', 'licenseNumber', 'licensedBeds', 'address', 'timeZone'] as const

/** The contract's limit. */
const MAX_BEDS = 9999

/** What is in the form: text, as typed. */
type Draft = Record<(typeof FIELDS)[number], string>

/** Adds a location, or edits `facility` when it is given. */
export function LocationForm({ facility }: { facility?: Facility }) {
  const { call } = useSession()
  const navigate = useNavigate()
  const [draft, setDraft] = useState(() => draftOf(facility))
  const { formRef, byField, general, failure, clear, showViolations, showFailure } =
    useFormErrors(FIELDS)
  const [working, submit] = useSubmit()
  const storedZone = facility?.timeZone
  const zones = useMemo(() => otherZones(storedZone), [storedZone])
  const backTo = facility ? `/locations/${facility.id}` : '/locations'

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
    const problems = problemsIn(draft)
    if (problems.length > 0) {
      showViolations(problems)
      return
    }

    clear()
    const values = valuesOf(draft)
    const changes = facility && changesBetween(facility, values)
    if (changes && Object.keys(changes).length === 0) {
      void navigate(backTo, { replace: true })
      return
    }

    void submit(
      () =>
        call(changes ? updateFacility(facility.id, changes) : createFacility(values)),
      (result) => {
        if (result.ok) {
          void navigate(`/locations/${result.data.id}`, { replace: true })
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
      <FormField label="License number (optional)" error={byField.licenseNumber}>
        {(control) => <Input {...control} {...field('licenseNumber')} autoComplete="off" />}
      </FormField>
      <FormField label="Licensed beds" error={byField.licensedBeds}>
        {(control) => (
          <Input
            {...control}
            {...field('licensedBeds')}
            inputMode="numeric"
            autoComplete="off"
            className="max-w-40"
          />
        )}
      </FormField>
      <FormField label="Address" error={byField.address}>
        {(control) => (
          <Textarea {...control} {...field('address')} rows={3} autoComplete="off" />
        )}
      </FormField>
      <FormField label="Time zone" error={byField.timeZone}>
        {(control) => (
          <NativeSelect {...control} {...field('timeZone')}>
            <option value="">Choose a time zone</option>
            <optgroup label="United States">
              {usZones.map((zone) => (
                <option key={zone} value={zone}>
                  {timeZoneLabel(zone)}
                </option>
              ))}
            </optgroup>
            <optgroup label="All others">
              {zones.map((zone) => (
                <option key={zone} value={zone}>
                  {zone}
                </option>
              ))}
            </optgroup>
          </NativeSelect>
        )}
      </FormField>
      {failure && (
        <FailureNotice failure={failure} onRetry={save} messages={LOCATION_MESSAGES} />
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

function draftOf(facility?: Facility): Draft {
  return {
    name: facility?.name ?? '',
    licenseNumber: facility?.licenseNumber ?? '',
    licensedBeds: facility?.licensedBeds.toString() ?? '',
    address: facility?.address ?? '',
    timeZone: facility?.timeZone ?? '',
  }
}

/** Only what the form can tell without the API: what is missing, and whether beds is a number. */
function problemsIn(draft: Draft): Violation[] {
  const problems: Violation[] = []
  if (draft.name.trim() === '') {
    problems.push({ field: 'name', message: 'Enter a name.' })
  }
  const beds = draft.licensedBeds.trim()
  if (!/^\d+$/.test(beds) || Number(beds) < 1 || Number(beds) > MAX_BEDS) {
    problems.push({
      field: 'licensedBeds',
      message: `Enter the number of licensed beds, from 1 to ${MAX_BEDS}.`,
    })
  }
  if (draft.address.trim() === '') {
    problems.push({ field: 'address', message: 'Enter the address.' })
  }
  if (draft.timeZone === '') {
    problems.push({ field: 'timeZone', message: 'Choose a time zone.' })
  }

  return problems
}

function valuesOf(draft: Draft): NewFacility & { licenseNumber: string } {
  return {
    name: draft.name,
    // Only spaces also means none.
    licenseNumber: draft.licenseNumber.trim() === '' ? '' : draft.licenseNumber,
    licensedBeds: Number(draft.licensedBeds),
    address: draft.address,
    timeZone: draft.timeZone,
  }
}

function changesBetween(
  facility: Facility,
  values: ReturnType<typeof valuesOf>,
): FacilityChanges {
  const changes: FacilityChanges = {}
  if (values.name !== facility.name) changes.name = values.name
  if (values.licenseNumber !== (facility.licenseNumber ?? '')) {
    changes.licenseNumber = values.licenseNumber
  }
  if (values.licensedBeds !== facility.licensedBeds) {
    changes.licensedBeds = values.licensedBeds
  }
  if (values.address !== facility.address) changes.address = values.address
  if (values.timeZone !== facility.timeZone) changes.timeZone = values.timeZone

  return changes
}
