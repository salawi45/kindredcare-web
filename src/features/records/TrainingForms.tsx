import { useNavigate, useParams } from 'react-router'
import type { Violation } from '@/api/client'
import type { Training, TrainingDelivery } from '@/api/planned'
import { listStaff, type StaffMember } from '@/api/staff'
import { addTrainingDocument, createTraining, getTraining, updateTraining } from '@/api/trainings'
import { Loaded } from '@/components/CardSection'
import { NewFileForm } from '@/components/NewFileForm'
import { PageTop } from '@/components/PageTop'
import { CheckListField, ChipsField, RecordForm, TextField } from '@/components/RecordForm'
import { DELIVERIES, TRAINING_MESSAGES } from '@/features/records/words'
import { together, useLoad } from '@/hooks/useLoad'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { shortDay, today } from '@/lib/days'
import { typesByClass } from '@/lib/files'
import { nameOf } from '@/lib/people'

const TRAININGS = '/records/trainings'

export function NewTrainingPage() {
  const load = useLoad(listStaff())

  return (
    <>
      <PageTop title="Record a session" detail="The certificate is added on the next page." />
      <Loaded load={load}>{(staff) => <TrainingForm staff={staff} />}</Loaded>
    </>
  )
}

export function EditTrainingPage() {
  const { id = '' } = useParams()
  const load = together(useLoad(getTraining(id)), useLoad(listStaff()))

  return (
    <>
      <PageTop title="Edit session" />
      <Loaded load={load} messages={TRAINING_MESSAGES}>
        {([training, staff]) => <TrainingForm training={training} staff={staff} />}
      </Loaded>
    </>
  )
}

function TrainingForm({ training, staff }: { training?: Training; staff: StaffMember[] }) {
  const { call } = useSession()
  const navigate = useNavigate()
  const form = useRecordForm({
    initial: {
      name: training?.name ?? '',
      heldOn: training?.heldOn ?? today(),
      hours: String(training?.hours ?? ''),
      content: training?.content ?? '',
      delivery: (training?.delivery ?? '') as string,
      participantIds: training?.participants.map(({ id }) => id) ?? [],
    },
    check: (draft) => {
      const problems: Violation[] = missing(draft, {
        name: 'Enter the name of the training.',
        heldOn: 'Enter a date.',
        content: 'Say in a few words what it covered.',
        delivery: 'Choose how it was given.',
        participantIds: 'Choose who completed it.',
      })
      if (!(hoursOf(draft.hours) > 0)) {
        problems.push({ field: 'hours', message: 'Enter how many hours, such as 1.5.' })
      }

      return problems
    },
    send: (draft) => {
      const change = {
        ...draft,
        hours: hoursOf(draft.hours),
        delivery: draft.delivery as TrainingDelivery,
      }

      return call(training ? updateTraining(training.id, change) : createTraining(change))
    },
    onSaved: ({ id }) => void navigate(`${TRAININGS}/${id}`, { replace: true }),
  })

  return (
    <RecordForm
      form={form}
      cancelTo={training ? `${TRAININGS}/${training.id}` : TRAININGS}
      saveLabel={training ? 'Save' : 'Record it'}
    >
      <TextField
        form={form}
        name="name"
        label="Exact name"
        hint="As written on the certificate."
      />
      <TextField form={form} name="heldOn" type="date" max={today()} label="Date" />
      <TextField form={form} name="hours" label="Hours" hint="Such as 1.5." short />
      <TextField
        form={form}
        name="content"
        label="Content"
        hint="What it covered, in one line."
      />
      <ChipsField form={form} name="delivery" label="How it was given" options={DELIVERIES} />
      <CheckListField
        form={form}
        name="participantIds"
        label="Who completed it"
        options={staff
          .filter(({ id, status }) => status === 'active' || form.draft.participantIds.includes(id))
          .map((person) => ({ value: person.id, label: nameOf(person) }))}
      />
    </RecordForm>
  )
}

/** "1.5" or "1,5". Anything else is not a number. */
function hoursOf(text: string): number {
  return text.trim() === '' ? Number.NaN : Number(text.trim().replace(',', '.'))
}

export function NewTrainingFilePage() {
  const { id = '' } = useParams()
  const load = useLoad(getTraining(id))
  const training = load.result?.ok ? load.result.data : null

  return (
    <>
      <PageTop
        title="Add file"
        detail={training && `${training.name}, ${shortDay(training.heldOn)}`}
      />
      <Loaded load={load} messages={TRAINING_MESSAGES}>
        {() => (
          <NewFileForm
            offer={(types) =>
              typesByClass(types, 'training', [
                { label: 'About a training', accessClass: 'staff_file' },
              ])
            }
            firstChosen
            request={(document) => addTrainingDocument(id, document)}
            backTo={`${TRAININGS}/${id}`}
          />
        )}
      </Loaded>
    </>
  )
}
