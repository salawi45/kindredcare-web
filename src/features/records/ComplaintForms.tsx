import { useNavigate, useParams } from 'react-router'
import {
  addComplaintDocument,
  createComplaint,
  getComplaint,
  updateComplaint,
} from '@/api/complaints'
import { listFacilities, type Facility } from '@/api/facilities'
import type { Complaint, ComplaintSource } from '@/api/planned'
import { Loaded } from '@/components/CardSection'
import { NewFileForm } from '@/components/NewFileForm'
import { PageTop } from '@/components/PageTop'
import { ChipsField, RecordForm, TextField } from '@/components/RecordForm'
import { COMPLAINT_MESSAGES, COMPLAINT_SOURCES } from '@/features/records/words'
import { together, useLoad } from '@/hooks/useLoad'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { shortDay } from '@/lib/days'
import { typesByClass } from '@/lib/files'
import { todayAt } from '@/lib/houses'

const COMPLAINTS = '/records/complaints'

export function NewComplaintPage() {
  const houses = useLoad(listFacilities())

  return (
    <>
      <PageTop
        title="Log a complaint"
        detail="What it is about stays on the form, which is added on the next page."
      />
      <Loaded load={houses}>{(loaded) => <ComplaintForm houses={loaded} />}</Loaded>
    </>
  )
}

export function EditComplaintPage() {
  const { id = '' } = useParams()
  const load = together(useLoad(getComplaint(id)), useLoad(listFacilities()))

  return (
    <>
      <PageTop title="Edit complaint" />
      <Loaded load={load} messages={COMPLAINT_MESSAGES}>
        {([complaint, houses]) => <ComplaintForm houses={houses} complaint={complaint} />}
      </Loaded>
    </>
  )
}

function ComplaintForm({ houses, complaint }: { houses: Facility[]; complaint?: Complaint }) {
  const { call } = useSession()
  const navigate = useNavigate()
  const today = todayAt(houses)
  const offered = houses.filter(({ id, active }) => active || id === complaint?.facility.id)
  const form = useRecordForm({
    initial: {
      facilityId: complaint?.facility.id ?? (offered.length === 1 ? offered[0].id : ''),
      receivedFrom: (complaint?.receivedFrom ?? '') as string,
      receivedOn: complaint?.receivedOn ?? today,
    },
    check: (draft) =>
      missing(draft, {
        facilityId: 'Choose a location.',
        receivedFrom: 'Choose who complained.',
        receivedOn: 'Enter a date.',
      }),
    send: (draft) => {
      const change = { ...draft, receivedFrom: draft.receivedFrom as ComplaintSource }

      return call(complaint ? updateComplaint(complaint.id, change) : createComplaint(change))
    },
    onSaved: ({ id }) => void navigate(`${COMPLAINTS}/${id}`, { replace: true }),
  })

  return (
    <RecordForm
      form={form}
      cancelTo={complaint ? `${COMPLAINTS}/${complaint.id}` : COMPLAINTS}
      saveLabel={complaint ? 'Save' : 'Log it'}
    >
      <ChipsField
        form={form}
        name="facilityId"
        label="Location"
        options={offered.map(({ id, name }) => ({ value: id, label: name }))}
      />
      <ChipsField form={form} name="receivedFrom" label="From" options={COMPLAINT_SOURCES} />
      <TextField
        form={form}
        name="receivedOn"
        type="date"
        max={today}
        label="Date"
        hint="The dates of the three steps count from here."
      />
    </RecordForm>
  )
}

export function NewComplaintFilePage() {
  const { id = '' } = useParams()
  const load = useLoad(getComplaint(id))
  const complaint = load.result?.ok ? load.result.data : null

  return (
    <>
      <PageTop
        title="Add file"
        detail={
          complaint && `Complaint of ${shortDay(complaint.receivedOn)}, ${complaint.facility.name}`
        }
      />
      <Loaded load={load} messages={COMPLAINT_MESSAGES}>
        {() => (
          <NewFileForm
            offer={(types) =>
              typesByClass(types, 'complaint', [
                { label: 'About a complaint', accessClass: 'resident' },
              ])
            }
            request={(document) => addComplaintDocument(id, document)}
            backTo={`${COMPLAINTS}/${id}`}
          />
        )}
      </Loaded>
    </>
  )
}
