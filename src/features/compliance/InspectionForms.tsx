import { useNavigate, useParams } from 'react-router'
import { listFacilities, type Facility } from '@/api/facilities'
import {
  addInspectionDocument,
  createInspection,
  getInspection,
  updateInspection,
} from '@/api/inspections'
import type { Inspection, InspectionVerdict } from '@/api/planned'
import { Loaded } from '@/components/CardSection'
import { NewFileForm } from '@/components/NewFileForm'
import { PageTop } from '@/components/PageTop'
import { ChipsField, RecordForm, TextField } from '@/components/RecordForm'
import { INSPECTION_MESSAGES, VERDICTS } from '@/features/compliance/words'
import { together, useLoad } from '@/hooks/useLoad'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { shortDay } from '@/lib/days'
import { typesByClass } from '@/lib/files'
import { activeHouses, todayAt } from '@/lib/houses'

const LOG = '/compliance/inspections'
const NONE = 'none'

export function NewInspectionPage() {
  const houses = useLoad(listFacilities())

  return (
    <>
      <PageTop title="Log an inspection" detail="The report is added on the next page." />
      <Loaded load={houses}>{(loaded) => <InspectionForm houses={loaded} />}</Loaded>
    </>
  )
}

export function EditInspectionPage() {
  const { id = '' } = useParams()
  const load = together(useLoad(getInspection(id)), useLoad(listFacilities()))

  return (
    <>
      <PageTop title="Edit inspection" />
      <Loaded load={load} messages={INSPECTION_MESSAGES}>
        {([inspection, houses]) => <InspectionForm houses={houses} inspection={inspection} />}
      </Loaded>
    </>
  )
}

function InspectionForm({ houses, inspection }: { houses: Facility[]; inspection?: Inspection }) {
  const { call } = useSession()
  const navigate = useNavigate()
  const today = todayAt(houses)
  const offered = houses.filter(
    (house) => house.active || house.id === inspection?.facility.id,
  )
  const form = useRecordForm({
    initial: {
      facilityId:
        inspection?.facility.id ?? (activeHouses(houses).length === 1 ? offered[0].id : ''),
      inspectedOn: inspection?.inspectedOn ?? today,
      subject: inspection?.subject ?? '',
      inspector: inspection?.inspector ?? '',
      verdict: (inspection?.verdict ?? NONE) as string,
    },
    check: (draft) =>
      missing(draft, {
        facilityId: 'Choose a location.',
        inspectedOn: 'Enter the day of the visit.',
        subject: 'Say what it was about.',
        inspector: 'Say who came.',
      }),
    send: ({ verdict, ...rest }) => {
      const change = { ...rest, verdict: verdict === NONE ? null : (verdict as InspectionVerdict) }

      return call(
        inspection ? updateInspection(inspection.id, change) : createInspection(change),
      )
    },
    onSaved: ({ id }) => void navigate(`${LOG}/${id}`, { replace: true }),
  })

  return (
    <RecordForm
      form={form}
      cancelTo={inspection ? `${LOG}/${inspection.id}` : LOG}
      saveLabel={inspection ? 'Save' : 'Log it'}
    >
      <ChipsField
        form={form}
        name="facilityId"
        label="Location"
        options={offered.map(({ id, name }) => ({ value: id, label: name }))}
      />
      <TextField form={form} name="inspectedOn" type="date" max={today} label="Day of the visit" />
      <TextField
        form={form}
        name="subject"
        label="What it was about"
        hint="For example “Fire alarm” or “Yearly state survey”. No names."
      />
      <TextField form={form} name="inspector" label="Who came" hint="The company or the agency." />
      <ChipsField
        form={form}
        name="verdict"
        label="Verdict on the report"
        hint="As it is written on the report."
        options={[...VERDICTS, { value: NONE, label: 'No report yet' }]}
      />
    </RecordForm>
  )
}

export function NewInspectionFilePage() {
  const { id = '' } = useParams()
  const load = useLoad(getInspection(id))
  const inspection = load.result?.ok ? load.result.data : null

  return (
    <>
      <PageTop
        title="Add file"
        detail={
          inspection &&
          `${inspection.subject}, ${inspection.facility.name}, ${shortDay(inspection.inspectedOn)}`
        }
      />
      <Loaded load={load} messages={INSPECTION_MESSAGES}>
        {() => (
          <NewFileForm
            offer={(types) =>
              typesByClass(types, 'facility', [
                { label: 'Reports', accessClass: 'standard' },
                { label: 'Reports that name residents', accessClass: 'resident_health' },
              ])
            }
            request={(document) => addInspectionDocument(id, document)}
            backTo={`${LOG}/${id}`}
          />
        )}
      </Loaded>
    </>
  )
}
