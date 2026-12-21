import { useRef } from 'react'
import { useNavigate } from 'react-router'
import type { Result } from '@/api/client'
import { listFacilities, type Facility } from '@/api/facilities'
import { addToStaffMember, createStaffMember, updateStaffMember, type StaffMember } from '@/api/staff'
import { listEntries, type ListEntry } from '@/api/staffLists'
import { Loaded } from '@/components/CardSection'
import { PageHeading } from '@/components/PageHeading'
import {
  CheckListField,
  FormPart,
  RecordForm,
  SelectField,
  TextField,
} from '@/components/RecordForm'
import { together, useLoad } from '@/hooks/useLoad'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { activeHouses, todayAt } from '@/lib/houses'

export function NewStaffPage() {
  const load = together(useLoad(listFacilities()), useLoad(listEntries('positions')))

  return (
    <>
      <PageHeading title="Add staff member" />
      <Loaded load={load}>
        {([houses, positions]) => <NewStaffForm houses={houses} positions={positions} />}
      </Loaded>
    </>
  )
}

function NewStaffForm({ houses, positions }: { houses: Facility[]; positions: ListEntry[] }) {
  const { call } = useSession()
  const navigate = useNavigate()
  const offered = activeHouses(houses)
  // Added already, when a later step was refused: Save must not add them twice.
  const added = useRef<StaffMember>(null)

  const form = useRecordForm({
    initial: {
      firstName: '',
      lastName: '',
      workEmail: '',
      workPhone: '',
      hireDate: todayAt(houses),
      facilityId: offered.length === 1 ? [offered[0].id] : [],
      positionId: '',
    },
    check: (draft) =>
      missing(draft, {
        firstName: 'Enter a first name.',
        lastName: 'Enter a last name.',
        hireDate: 'Enter a hire date.',
      }),
    send: async ({ facilityId, positionId, ...details }): Promise<Result<StaffMember>> => {
      let saved = await call(
        added.current
          ? updateStaffMember(added.current.id, details)
          : createStaffMember(details),
      )
      if (!saved.ok) return saved
      added.current = saved.data
      const { id, hireDate } = saved.data

      // The first day of the job is the first day in the house and in the position.
      const missingHouses = facilityId.filter(
        (house) => !added.current?.facilityAssignments.some(({ facility }) => facility.id === house),
      )
      for (const house of missingHouses) {
        const entry = { facilityId: house, startedOn: hireDate }
        saved = await call(addToStaffMember(id, 'facility-assignments', entry))
        if (!saved.ok) return saved
        added.current = saved.data
      }
      if (positionId !== '') {
        const entry = { positionId, startedOn: hireDate }
        saved = await call(addToStaffMember(id, 'position-assignments', entry))
      }

      return saved
    },
    onSaved: ({ id }) => void navigate(`/staff/${id}`, { replace: true }),
  })

  return (
    <RecordForm form={form} cancelTo="/staff" saveLabel="Add staff member" workingLabel="Adding…">
      <FormPart title="Person">
        <div className="grid gap-5 md:grid-cols-2">
          <TextField form={form} name="firstName" label="First name" />
          <TextField form={form} name="lastName" label="Last name" />
        </div>
        <TextField form={form} name="workEmail" type="email" label="Work email (optional)" />
        <TextField form={form} name="workPhone" type="tel" label="Work phone (optional)" />
        <TextField form={form} name="hireDate" type="date" label="Hire date" />
      </FormPart>
      <FormPart title="Work, from the first day">
        <CheckListField
          form={form}
          name="facilityId"
          label="Locations"
          options={offered.map(({ id, name }) => ({ value: id, label: name }))}
        />
        <SelectField
          form={form}
          name="positionId"
          label="Position"
          hint="Someone with several positions gets the others on their page."
          placeholder="No position yet"
          options={positions
            .filter(({ active }) => active)
            .map(({ id, name }) => ({ value: id, label: name }))}
        />
      </FormPart>
    </RecordForm>
  )
}
