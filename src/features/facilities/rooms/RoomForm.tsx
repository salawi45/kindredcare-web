import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import type { Facility } from '@/api/facilities'
import { createRoom, updateRoom, type Room, type RoomChanges } from '@/api/rooms'
import { FailureNotice } from '@/components/FailureNotice'
import { FormField } from '@/components/FormField'
import { FormErrors } from '@/components/Notice'
import { Button, buttonVariants } from '@/components/ui/button'
import { formCardClassName } from '@/components/ui/card'
import { Choicebox } from '@/components/ui/choicebox'
import { Input } from '@/components/ui/input'
import { LOCATION_MESSAGES, ROOM_MESSAGES } from '@/features/facilities/messages'
import { useFormErrors } from '@/hooks/useFormErrors'
import { useSession } from '@/hooks/useSession'
import { useSubmit } from '@/hooks/useSubmit'
import { cn } from '@/lib/utils'

const FIELDS = ['name', 'beds'] as const

/** The regulation allows two residents per room at most (D-059). */
const BEDS = [
  { value: '1', title: '1 bed', description: 'For one resident.' },
  { value: '2', title: '2 beds', description: 'For two residents, the most a room may have.' },
] as const

type Beds = (typeof BEDS)[number]['value']

interface RoomFormProps {
  facility: Facility
  /** The room to edit. Without it, the form adds one. */
  room?: Room
}

export function RoomForm({ facility, room }: RoomFormProps) {
  const { call } = useSession()
  const navigate = useNavigate()
  const [name, setName] = useState(room?.name ?? '')
  const [beds, setBeds] = useState<Beds>(room?.beds === 2 ? '2' : '1')
  const { formRef, byField, general, failure, clear, showViolations, showFailure } =
    useFormErrors(FIELDS)
  const [working, submit] = useSubmit()
  const backTo = `/locations/${facility.id}`

  function save() {
    if (name.trim() === '') {
      showViolations([{ field: 'name', message: 'Enter a name.' }])
      return
    }

    clear()
    const values = { name, beds: Number(beds) }
    const changes = room && changesBetween(room, values)
    if (changes && Object.keys(changes).length === 0) {
      void navigate(backTo, { replace: true })
      return
    }

    void submit(
      () =>
        call(
          room && changes
            ? updateRoom(facility.id, room.id, changes)
            : createRoom(facility.id, values),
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
        {(control) => (
          <Input
            {...control}
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="off"
          />
        )}
      </FormField>
      <FormField label="Beds" error={byField.beds} group>
        {(control) => (
          <Choicebox {...control} options={BEDS} value={beds} onValueChange={setBeds} />
        )}
      </FormField>
      {failure && (
        <FailureNotice
          failure={failure}
          onRetry={save}
          messages={room ? ROOM_MESSAGES : LOCATION_MESSAGES}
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

function changesBetween(room: Room, values: { name: string; beds: number }): RoomChanges {
  const changes: RoomChanges = {}
  if (values.name !== room.name) changes.name = values.name
  if (values.beds !== room.beds) changes.beds = values.beds

  return changes
}
