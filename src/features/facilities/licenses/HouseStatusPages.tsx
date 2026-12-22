import { useNavigate, useParams } from 'react-router'
import { getFacility, type Facility } from '@/api/facilities'
import {
  addHouseStatusDocument,
  createHouseStatus,
  getHouseStatus,
  listHouseStatuses,
  voidHouseStatus,
} from '@/api/houseStatuses'
import type { HouseStatus, HouseStatuses } from '@/api/planned'
import { Loaded } from '@/components/CardSection'
import { ConfirmAction } from '@/components/ConfirmAction'
import { Detail, Details } from '@/components/Details'
import { FilesCard } from '@/components/FilesCard'
import { NewFileForm } from '@/components/NewFileForm'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { ChipsField, RecordForm, TextAreaField, TextField } from '@/components/RecordForm'
import { STATUS_MESSAGES } from '@/features/facilities/licenses/words'
import { nothing, together, useLoad } from '@/hooks/useLoad'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { longDay } from '@/lib/days'
import { typesByClass } from '@/lib/files'
import { statusLabel, STATUSES, todayAt } from '@/lib/houses'

export function HouseStatusPage() {
  const { id = '', statusId = '' } = useParams()
  const { isAdministrator } = useSession()
  const navigate = useNavigate()
  const load = useLoad(getHouseStatus(id, statusId))
  const status = load.result?.ok ? load.result.data : null

  return (
    <>
      <PageTop
        title="Open or closed"
        heading={status ? statusLabel(status.status) : undefined}
        detail={status?.facility.name}
      >
        <ButtonLink to={`/locations/${id}`}>Location</ButtonLink>
      </PageTop>
      <Loaded load={load} messages={STATUS_MESSAGES}>
        {({ startedOn, reason, expectedReopeningOn, documents }) => (
          <>
            <Details>
              <Detail label="First day">{longDay(startedOn)}</Detail>
              {reason && <Detail label="Reason">{reason}</Detail>}
              {expectedReopeningOn && (
                <Detail label="Expected to reopen">{longDay(expectedReopeningOn)}</Detail>
              )}
            </Details>
            <FilesCard
              load={nothing(documents)}
              addTo={
                isAdministrator ? `/locations/${id}/status/${statusId}/files/new` : undefined
              }
            />
            {isAdministrator && (
              <ConfirmAction
                label="Remove this change"
                question="Remove this change?"
                consequence="Do this only for one entered by mistake. The location is then as it was before."
                confirmLabel="Remove"
                workingLabel="Removing…"
                destructive
                request={() => voidHouseStatus(id, statusId)}
                onDone={() => {
                  void navigate(`/locations/${id}`, { replace: true })
                  return 'leaving'
                }}
              />
            )}
          </>
        )}
      </Loaded>
    </>
  )
}

export function NewHouseStatusPage() {
  const { id = '' } = useParams()
  const load = together(useLoad(getFacility(id)), useLoad(listHouseStatuses(id)))

  return (
    <>
      <PageTop
        title="Open or close"
        detail={load.result?.ok ? load.result.data[0].name : undefined}
      />
      <Loaded load={load}>
        {([house, statuses]) => <StatusForm house={house} known={statuses} />}
      </Loaded>
    </>
  )
}

function StatusForm({ house, known }: { house: Facility; known: HouseStatuses }) {
  const { call } = useSession()
  const navigate = useNavigate()
  const today = todayAt([house])
  const now = known.statuses.at(0)?.status ?? 'open'
  const form = useRecordForm({
    initial: { status: '', reason: '', startedOn: today, expectedReopeningOn: '' },
    check: (draft) =>
      missing(draft, {
        status: 'Choose a status.',
        startedOn: 'Enter the first day.',
        ...(draft.status !== '' && draft.status !== 'open' && { reason: 'Say why it closes.' }),
      }),
    send: ({ status, reason, startedOn, expectedReopeningOn }) =>
      call(
        createHouseStatus(house.id, {
          status: status as HouseStatus,
          reason: reason || null,
          startedOn,
          expectedReopeningOn: status === 'temporarily_closed' ? expectedReopeningOn || null : null,
        }),
      ),
    onSaved: ({ id }) => void navigate(`/locations/${house.id}/status/${id}`, { replace: true }),
  })
  const { status } = form.draft
  const closes = status === 'temporarily_closed' || status === 'closed'

  return (
    <RecordForm form={form} cancelTo={`/locations/${house.id}`}>
      <p>{`Now: ${statusLabel(now).toLowerCase()}.`}</p>
      <ChipsField
        form={form}
        name="status"
        label="It becomes"
        options={STATUSES.filter(({ value }) => value !== now)}
      />
      <TextField form={form} name="startedOn" type="date" max={today} label="First day" />
      {closes && (
        <TextAreaField
          form={form}
          name="reason"
          label="Reason"
          hint="Don't name a resident."
          rows={2}
        />
      )}
      {status === 'temporarily_closed' && (
        <TextField
          form={form}
          name="expectedReopeningOn"
          type="date"
          label="Expected to reopen (optional)"
        />
      )}
      {closes && (
        <p className="text-muted-foreground">
          {known.daysWithoutResident === null
            ? 'People still live here. This does not move them: end or move their stays as well.'
            : 'The notice to the state is added on the next page.'}
        </p>
      )}
    </RecordForm>
  )
}

export function NewHouseStatusFilePage() {
  const { id = '', statusId = '' } = useParams()
  const load = useLoad(getHouseStatus(id, statusId))
  const status = load.result?.ok ? load.result.data : null

  return (
    <>
      <PageTop
        title="Add file"
        detail={status && `${statusLabel(status.status)}, ${status.facility.name}`}
      />
      <Loaded load={load} messages={STATUS_MESSAGES}>
        {() => (
          <NewFileForm
            offer={(types) =>
              typesByClass(types, 'closure', [{ label: 'Location', accessClass: 'standard' }])
            }
            request={(document) => addHouseStatusDocument(id, statusId, document)}
            backTo={`/locations/${id}/status/${statusId}`}
          />
        )}
      </Loaded>
    </>
  )
}
