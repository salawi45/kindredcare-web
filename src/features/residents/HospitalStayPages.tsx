import { useNavigate, useParams } from 'react-router'
import {
  createHospitalStay,
  listHospitalStays,
  updateHospitalStay,
} from '@/api/hospitalStays'
import type { HospitalStay } from '@/api/planned'
import { Loaded } from '@/components/CardSection'
import { ConfirmAction } from '@/components/ConfirmAction'
import { NotFoundPage } from '@/components/NotFoundPage'
import { Notice } from '@/components/Notice'
import { PageTop } from '@/components/PageTop'
import { RecordForm, TextField } from '@/components/RecordForm'
import { useResident } from '@/features/residents/useResident'
import { RESIDENT_MESSAGES } from '@/features/residents/words'
import { together, useLoad } from '@/hooks/useLoad'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { todayAt } from '@/lib/houses'
import { nameOf } from '@/lib/people'

export function NewHospitalStayPage() {
  const { id = '' } = useParams()
  const load = useResident(id)

  return (
    <>
      <PageTop
        title="Left for the hospital"
        detail={load.result?.ok ? nameOf(load.result.data[0]) : undefined}
      />
      <Loaded load={load} messages={RESIDENT_MESSAGES}>
        {([resident, houses]) =>
          resident.openStay ? (
            <HospitalForm
              residentId={id}
              today={todayAt(houses, resident.openStay.facility.id)}
            />
          ) : (
            <Notice>They don't live here now.</Notice>
          )
        }
      </Loaded>
    </>
  )
}

export function EditHospitalStayPage() {
  const { id = '', hospitalStayId = '' } = useParams()
  const load = together(useResident(id), useLoad(listHospitalStays(id)))
  const loaded = load.result?.ok ? load.result.data : null
  const stay = loaded?.[1].find((item) => item.id === hospitalStayId)
  if (loaded && !stay) return <NotFoundPage />

  return (
    <>
      <PageTop
        title={stay && !stay.returnedOn ? 'Back from the hospital' : 'Edit hospital stay'}
        detail={loaded ? nameOf(loaded[0][0]) : undefined}
      />
      <Loaded load={load} messages={RESIDENT_MESSAGES}>
        {([[resident, houses]]) => (
          <HospitalForm
            residentId={id}
            stay={stay}
            today={todayAt(houses, resident.openStay?.facility.id)}
          />
        )}
      </Loaded>
    </>
  )
}

interface HospitalFormProps {
  residentId: string
  today: string
  /** The one to edit. Without it, the form adds one. */
  stay?: HospitalStay
}

function HospitalForm({ residentId, today, stay }: HospitalFormProps) {
  const { call } = useSession()
  const navigate = useNavigate()
  const backTo = `/residents/${residentId}`
  const goBack = () => void navigate(backTo, { replace: true })
  const isReturn = stay !== undefined && !stay.returnedOn
  const form = useRecordForm({
    initial: {
      leftOn: stay?.leftOn ?? today,
      destination: stay?.destination ?? '',
      returnedOn: isReturn ? today : (stay?.returnedOn ?? ''),
    },
    check: (draft) =>
      missing(draft, {
        leftOn: 'Enter the day they left.',
        destination: 'Enter where they went.',
        ...(isReturn && { returnedOn: 'Enter the day they came back.' }),
      }),
    send: ({ returnedOn, ...draft }) => {
      const change = { ...draft, returnedOn: returnedOn || null }

      return call(
        stay
          ? updateHospitalStay(residentId, stay.id, change)
          : createHospitalStay(residentId, change),
      )
    },
    onSaved: goBack,
  })

  return (
    <>
      <RecordForm form={form} cancelTo={backTo}>
        <p>
          {isReturn
            ? 'A new assessment is then due within 48 hours.'
            : 'Their stay and their room are kept while they are away.'}
        </p>
        <TextField form={form} name="leftOn" type="date" max={today} label="Left on" />
        <TextField
          form={form}
          name="destination"
          label="Where"
          hint="The name of the hospital. Not why they went."
        />
        {stay && (
          <TextField
            form={form}
            name="returnedOn"
            type="date"
            max={today}
            label={isReturn ? 'Back on' : 'Back on (optional)'}
            hint={isReturn ? undefined : 'Leave it empty if they are still there.'}
          />
        )}
      </RecordForm>
      {stay && (
        <ConfirmAction
          label="Remove this hospital stay"
          question="Remove this hospital stay?"
          consequence="Do this only for one entered by mistake."
          confirmLabel="Remove"
          workingLabel="Removing…"
          destructive
          request={() => updateHospitalStay(residentId, stay.id, { voided: true })}
          onDone={() => {
            goBack()
            return 'leaving'
          }}
        />
      )}
    </>
  )
}
