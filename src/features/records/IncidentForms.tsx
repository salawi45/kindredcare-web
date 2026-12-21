import { useNavigate, useParams } from 'react-router'
import { listFacilities, type Facility } from '@/api/facilities'
import {
  addIncidentDocument,
  createIncident,
  getIncident,
  updateIncident,
} from '@/api/incidents'
import type { Incident, IncidentKind } from '@/api/planned'
import { Loaded } from '@/components/CardSection'
import { NewFileForm } from '@/components/NewFileForm'
import { PageTop } from '@/components/PageTop'
import { ChipsField, RecordForm, SelectField, TextField } from '@/components/RecordForm'
import { INCIDENT_KINDS, INCIDENT_MESSAGES, labelOf } from '@/features/records/words'
import { together, useLoad } from '@/hooks/useLoad'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { momentForInput, momentFromInput } from '@/lib/days'
import { typesByClass } from '@/lib/files'

const INCIDENTS = '/records/incidents'

export function NewIncidentPage() {
  const houses = useLoad(listFacilities())

  return (
    <>
      <PageTop title="Record an incident" detail="The report is added on the next page." />
      <Loaded load={houses}>{(loaded) => <IncidentForm houses={loaded} />}</Loaded>
    </>
  )
}

export function EditIncidentPage() {
  const { id = '' } = useParams()
  const load = together(useLoad(getIncident(id)), useLoad(listFacilities()))

  return (
    <>
      <PageTop title="Edit incident" />
      <Loaded load={load} messages={INCIDENT_MESSAGES}>
        {([incident, houses]) => <IncidentForm houses={houses} incident={incident} />}
      </Loaded>
    </>
  )
}

function IncidentForm({ houses, incident }: { houses: Facility[]; incident?: Incident }) {
  const { call } = useSession()
  const navigate = useNavigate()
  const offered = houses.filter(({ id, active }) => active || id === incident?.facility.id)
  const form = useRecordForm({
    initial: {
      facilityId: incident?.facility.id ?? (offered.length === 1 ? offered[0].id : ''),
      kind: (incident?.kind ?? '') as string,
      happenedAt: incident ? momentForInput(incident.happenedAt) : '',
      knownAt: momentForInput(incident?.knownAt),
    },
    check: (draft) =>
      missing(draft, {
        facilityId: 'Choose a location.',
        kind: 'Choose what kind of incident.',
        happenedAt: 'Enter when it happened.',
        knownAt: 'Enter when someone learned about it.',
      }),
    send: ({ facilityId, kind, happenedAt, knownAt }) => {
      const change = {
        facilityId,
        kind: kind as IncidentKind,
        happenedAt: momentFromInput(happenedAt),
        knownAt: momentFromInput(knownAt),
      }

      return call(incident ? updateIncident(incident.id, change) : createIncident(change))
    },
    onSaved: ({ id }) => void navigate(`${INCIDENTS}/${id}`, { replace: true }),
  })

  return (
    <RecordForm
      form={form}
      cancelTo={incident ? `${INCIDENTS}/${incident.id}` : INCIDENTS}
      saveLabel={incident ? 'Save' : 'Record it'}
    >
      <p>The story stays in the uploaded report.</p>
      <ChipsField
        form={form}
        name="facilityId"
        label="Location"
        options={offered.map(({ id, name }) => ({ value: id, label: name }))}
      />
      <SelectField
        form={form}
        name="kind"
        label="Kind"
        placeholder="Choose one"
        options={INCIDENT_KINDS}
      />
      <TextField form={form} name="happenedAt" type="datetime-local" label="When it happened" />
      <TextField
        form={form}
        name="knownAt"
        type="datetime-local"
        label="When it was learned"
        hint="The 24 hours for the report count from here."
      />
    </RecordForm>
  )
}

export function NewIncidentFilePage() {
  const { id = '' } = useParams()
  const load = useLoad(getIncident(id))
  const incident = load.result?.ok ? load.result.data : null

  return (
    <>
      <PageTop
        title="Add file"
        detail={
          incident && `${labelOf(INCIDENT_KINDS, incident.kind)}, ${incident.facility.name}`
        }
      />
      <Loaded load={load} messages={INCIDENT_MESSAGES}>
        {() => (
          <NewFileForm
            offer={(types) =>
              typesByClass(types, 'incident', [
                { label: 'About an incident', accessClass: 'resident_health' },
              ])
            }
            firstChosen
            request={(document) => addIncidentDocument(id, document)}
            backTo={`${INCIDENTS}/${id}`}
          />
        )}
      </Loaded>
    </>
  )
}
