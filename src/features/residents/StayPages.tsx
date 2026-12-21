import type { ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import type { Facility } from '@/api/facilities'
import { createStay, updateStay, type Resident, type Stay } from '@/api/residents'
import { Loaded } from '@/components/CardSection'
import { ConfirmAction } from '@/components/ConfirmAction'
import { NotFoundPage } from '@/components/NotFoundPage'
import { PageTop } from '@/components/PageTop'
import { ChipsField, RecordForm, SelectField, TextField } from '@/components/RecordForm'
import { useResident } from '@/features/residents/useResident'
import { END_REASONS, RESIDENT_MESSAGES, STAY_KINDS } from '@/features/residents/words'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { activeHouses, todayAt } from '@/lib/houses'
import { nameOf } from '@/lib/people'

/** Going back to a resident after a change to their stay. */
function useBack(residentId: string) {
  const navigate = useNavigate()
  const backTo = `/residents/${residentId}`

  return { backTo, goBack: () => void navigate(backTo, { replace: true }) }
}

export function NewStayPage() {
  const { id = '' } = useParams()
  const load = useResident(id)
  const person = load.result?.ok ? load.result.data[0] : null

  return (
    <>
      <PageTop title="Add stay" detail={person ? nameOf(person) : undefined} />
      <Loaded load={load} messages={RESIDENT_MESSAGES}>
        {([resident, houses]) => <NewStayForm resident={resident} houses={houses} />}
      </Loaded>
    </>
  )
}

function NewStayForm({ resident, houses }: { resident: Resident; houses: Facility[] }) {
  const { call } = useSession()
  const { backTo, goBack } = useBack(resident.id)
  const offered = activeHouses(houses)
  const form = useRecordForm({
    initial: {
      facilityId: offered.length === 1 ? offered[0].id : '',
      kind: 'long_term',
      admittedOn: todayAt(houses),
    },
    check: (draft) =>
      missing(draft, {
        facilityId: 'Choose a location.',
        admittedOn: 'Enter the move-in day.',
      }),
    send: (draft) =>
      call(createStay(resident.id, { ...draft, kind: draft.kind as Stay['kind'] })),
    onSaved: goBack,
  })

  return (
    <RecordForm form={form} cancelTo={backTo}>
      <ChipsField
        form={form}
        name="facilityId"
        label="Location"
        options={offered.map(({ id, name }) => ({ value: id, label: name }))}
      />
      <ChipsField form={form} name="kind" label="Kind of stay" options={STAY_KINDS} />
      <TextField form={form} name="admittedOn" type="date" label="Move-in day" />
    </RecordForm>
  )
}

/** The page of one stay: its resident, the stay itself and today at its house. */
function StayPage({
  title,
  children,
}: {
  title: string
  children: (resident: Resident, stay: Stay, today: string) => ReactNode
}) {
  const { id = '', stayId = '' } = useParams()
  const load = useResident(id)
  const person = load.result?.ok ? load.result.data[0] : null
  const stay = person?.stays.find((item) => item.id === stayId)
  if (person && !stay) return <NotFoundPage />

  return (
    <>
      <PageTop
        title={title}
        detail={person && stay ? `${nameOf(person)}, ${stay.facility.name}` : undefined}
      />
      <Loaded load={load} messages={RESIDENT_MESSAGES}>
        {([resident, houses]) =>
          stay && children(resident, stay, todayAt(houses, stay.facility.id))
        }
      </Loaded>
    </>
  )
}

export function EditStayPage() {
  return (
    <StayPage title="Edit stay">
      {(resident, stay) => <EditStayForm resident={resident} stay={stay} />}
    </StayPage>
  )
}

function EditStayForm({ resident, stay }: { resident: Resident; stay: Stay }) {
  const { call } = useSession()
  const { backTo, goBack } = useBack(resident.id)
  const ended = stay.endedOn !== null
  const form = useRecordForm({
    initial: {
      kind: stay.kind as string,
      admittedOn: stay.admittedOn,
      ...(ended && { endedOn: stay.endedOn ?? '', endReason: stay.endReason ?? '' }),
    } as { kind: string; admittedOn: string; endedOn: string; endReason: string },
    check: (draft) =>
      missing(draft, {
        admittedOn: 'Enter the move-in day.',
        ...(ended && { endReason: 'Choose a reason.' }),
      }),
    send: ({ kind, admittedOn, endedOn, endReason }) =>
      call(
        updateStay(resident.id, stay.id, {
          kind: kind as Stay['kind'],
          admittedOn,
          // An empty last day opens the stay again, and it then has no reason to have ended.
          ...(ended && { endedOn }),
          ...(ended && endedOn !== '' && { endReason: endReason as Stay['endReason'] }),
        }),
      ),
    onSaved: goBack,
  })

  return (
    <>
      <RecordForm form={form} cancelTo={backTo}>
        <ChipsField form={form} name="kind" label="Kind of stay" options={STAY_KINDS} />
        <TextField form={form} name="admittedOn" type="date" label="Move-in day" />
        {ended && (
          <>
            <TextField
              form={form}
              name="endedOn"
              type="date"
              label="Move-out day"
              hint="Leave it empty if they still live here."
            />
            <SelectField form={form} name="endReason" label="Reason" options={END_REASONS} />
          </>
        )}
      </RecordForm>
      <ConfirmAction
        label="Remove this stay"
        question="Remove this stay?"
        consequence="Do this only for a stay entered by mistake. It leaves the record, with its room."
        confirmLabel="Remove"
        workingLabel="Removing…"
        destructive
        request={() => updateStay(resident.id, stay.id, { voided: true })}
        onDone={() => {
          goBack()
          return 'leaving'
        }}
      />
    </>
  )
}

export function EndStayPage() {
  return (
    <StayPage title="End the stay">
      {(resident, stay, today) => <EndStayForm resident={resident} stay={stay} today={today} />}
    </StayPage>
  )
}

function EndStayForm({
  resident,
  stay,
  today,
}: {
  resident: Resident
  stay: Stay
  today: string
}) {
  const { call } = useSession()
  const { backTo, goBack } = useBack(resident.id)
  const form = useRecordForm({
    initial: { endedOn: today, endReason: '' },
    check: (draft) =>
      missing(draft, { endedOn: 'Enter the move-out day.', endReason: 'Choose a reason.' }),
    send: ({ endedOn, endReason }) =>
      call(
        updateStay(resident.id, stay.id, {
          endedOn,
          endReason: endReason as Stay['endReason'],
        }),
      ),
    onSaved: goBack,
  })

  return (
    <RecordForm form={form} cancelTo={backTo} saveLabel="End the stay">
      <p>Their bed is free from the move-out day. Everything recorded about them is kept.</p>
      <TextField form={form} name="endedOn" type="date" label="Move-out day" />
      <ChipsField form={form} name="endReason" label="Reason" options={END_REASONS} />
    </RecordForm>
  )
}
