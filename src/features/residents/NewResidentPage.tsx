import { useRef } from 'react'
import { useNavigate } from 'react-router'
import type { Result, Violation } from '@/api/client'
import { listFacilities, type Facility } from '@/api/facilities'
import { createNote } from '@/api/notes'
import { assignRoom, getOccupancy } from '@/api/occupancy'
import {
  createResident,
  createStay,
  updateResident,
  type Resident,
  type Stay,
} from '@/api/residents'
import { Loaded } from '@/components/CardSection'
import { PageHeading } from '@/components/PageHeading'
import {
  ChipsField,
  FormPart,
  RecordForm,
  TextAreaField,
  TextField,
} from '@/components/RecordForm'
import { bedOf, freeBeds } from '@/features/residents/beds'
import { BedField, LATER } from '@/features/residents/BedField'
import { NOTE_RULE, STAY_KINDS } from '@/features/residents/words'
import { useLoad } from '@/hooks/useLoad'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { isDay } from '@/lib/days'
import { shows } from '@/lib/features'
import { activeHouses, todayAt } from '@/lib/houses'

export function NewResidentPage() {
  const houses = useLoad(listFacilities())

  return (
    <>
      <PageHeading title="Add resident" />
      <Loaded load={houses}>
        {(loaded) =>
          activeHouses(loaded).length === 0 ? (
            <p>A resident lives at a location, and there is no active one yet.</p>
          ) : (
            <NewResidentForm houses={loaded} />
          )
        }
      </Loaded>
    </>
  )
}

/** What could not be saved with a resident who was. Their page says it. */
export interface NotSaved {
  notSaved: 'room' | 'note'
}

function NewResidentForm({ houses }: { houses: Facility[] }) {
  const { call } = useSession()
  const navigate = useNavigate()
  const offered = activeHouses(houses)
  const withRooms = shows('rooms-and-beds')
  // Added already, when the stay was refused: pressing Save again must not add them twice.
  const added = useRef<Resident>(null)
  const notSaved = useRef<NotSaved['notSaved']>(null)

  const initial = {
    firstName: '',
    lastName: '',
    preferredName: '',
    dateOfBirth: '',
    facilityId: offered.length === 1 ? offered[0].id : '',
    kind: 'long_term',
    admittedOn: todayAt(houses),
    roomId: '',
    body: '',
  }
  const form = useRecordForm({
    initial,
    check: (draft) =>
      missing(draft, {
        firstName: 'Enter a first name.',
        lastName: 'Enter a last name.',
        dateOfBirth: 'Enter a date of birth.',
        facilityId: 'Choose a location.',
        admittedOn: 'Enter the move-in day.',
        ...(withRooms && { roomId: 'Choose a room, or decide later.' }),
      }),
    send: save,
    onSaved: ({ id }) =>
      void navigate(`/residents/${id}`, {
        replace: true,
        state: notSaved.current && ({ notSaved: notSaved.current } satisfies NotSaved),
      }),
  })
  const { draft } = form
  const occupancy = useLoad(
    withRooms && draft.facilityId !== '' && isDay(draft.admittedOn)
      ? getOccupancy(draft.admittedOn, draft.facilityId)
      : null,
  )

  async function save(values: typeof initial): Promise<Result<Resident>> {
    const { firstName, lastName, preferredName, dateOfBirth } = values
    const { facilityId, kind, admittedOn, roomId, body } = values
    const wantsRoom = roomId !== '' && roomId !== LATER

    // Someone else can have taken the bed since this form opened. Checked before anything is
    // saved, so the person is never added without the bed they were promised.
    if (wantsRoom) {
      const now = await call(getOccupancy(admittedOn, facilityId))
      if (!now.ok) return now
      if (!freeBeds(now.data[0]).some(({ value }) => value === roomId)) {
        occupancy.refresh()
        return refused({ field: 'roomId', message: 'This bed is taken. Choose another one.' })
      }
    }

    const person = { firstName, lastName, preferredName, dateOfBirth }
    const saved = await call(
      added.current ? updateResident(added.current.id, person) : createResident(person),
    )
    if (!saved.ok) return saved
    added.current = saved.data

    const stay = { facilityId, kind: kind as Stay['kind'], admittedOn }
    const settled = await call(createStay(saved.data.id, stay))
    if (!settled.ok) return settled
    const { id, openStay } = settled.data

    if (wantsRoom && openStay) {
      const room = await call(
        assignRoom(id, openStay.id, { ...bedOf(roomId), startedOn: admittedOn }),
      )
      if (!room.ok) notSaved.current = 'room'
    }
    if (body.trim() !== '') {
      const note = await call(createNote(id, { kind: 'admission', day: admittedOn, body }))
      if (!note.ok) notSaved.current = 'note'
    }

    return settled
  }

  return (
    <RecordForm form={form} cancelTo="/residents" saveLabel="Add resident" workingLabel="Adding…">
      <FormPart title="Person">
        <div className="grid gap-5 md:grid-cols-2">
          <TextField form={form} name="firstName" label="First name" />
          <TextField form={form} name="lastName" label="Last name" />
        </div>
        <TextField
          form={form}
          name="preferredName"
          label="Preferred name (optional)"
          hint="What people call them, if it isn't their first name."
        />
        <TextField form={form} name="dateOfBirth" type="date" label="Date of birth" />
      </FormPart>
      <FormPart title="Stay">
        {houses.length > 1 && (
          <ChipsField
            form={form}
            name="facilityId"
            label="Location"
            options={offered.map(({ id, name }) => ({ value: id, label: name }))}
          />
        )}
        <ChipsField form={form} name="kind" label="Kind of stay" options={STAY_KINDS} />
        <TextField form={form} name="admittedOn" type="date" label="Move-in day" />
      </FormPart>
      {withRooms && (
        <FormPart title="Room and bed">
          <BedField
            form={form}
            occupancy={draft.facilityId === '' ? undefined : occupancy.result}
            canWait
          />
        </FormPart>
      )}
      {shows('notes') && (
        <FormPart title="Admission note">
          <TextAreaField
            form={form}
            name="body"
            label="Note (optional)"
            hint="How the move went, and what the next shift should know."
            note={NOTE_RULE}
          />
        </FormPart>
      )}
    </RecordForm>
  )
}

function refused(...violations: Violation[]): Result<never> {
  return { ok: false, failure: { kind: 'invalid', violations } }
}
