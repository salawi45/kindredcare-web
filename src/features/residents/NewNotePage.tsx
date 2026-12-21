import { useNavigate, useParams } from 'react-router'
import { createNote, listNotes } from '@/api/notes'
import type { ResidentNoteKind } from '@/api/planned'
import type { Stay } from '@/api/residents'
import { Loaded } from '@/components/CardSection'
import { Notice } from '@/components/Notice'
import { PageTop } from '@/components/PageTop'
import { ChipsField, RecordForm, TextAreaField, TextField } from '@/components/RecordForm'
import { useResident } from '@/features/residents/useResident'
import { NOTE_RULE, RESIDENT_MESSAGES } from '@/features/residents/words'
import { together, useLoad } from '@/hooks/useLoad'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { todayAt } from '@/lib/houses'
import { nameOf } from '@/lib/people'

const KINDS = [
  { value: 'day', label: 'About a day' },
  { value: 'admission', label: 'Admission note' },
]

export function NewNotePage() {
  const { id = '' } = useParams()
  const load = together(useResident(id), useLoad(listNotes(id)))
  const person = load.result?.ok ? load.result.data[0][0] : null

  return (
    <>
      <PageTop title="Add note" detail={person ? `About ${nameOf(person)}` : undefined} />
      <Loaded load={load} messages={RESIDENT_MESSAGES}>
        {([[{ openStay }, houses], notes]) =>
          openStay ? (
            <NoteForm
              residentId={id}
              stay={openStay}
              today={todayAt(houses, openStay.facility.id)}
              canBeAdmission={
                !notes.some(
                  (note) => note.kind === 'admission' && note.residencyId === openStay.id,
                )
              }
            />
          ) : (
            <Notice>They don't live here now, so there is no day to write about.</Notice>
          )
        }
      </Loaded>
    </>
  )
}

interface NoteFormProps {
  residentId: string
  stay: Stay
  today: string
  /** There is one admission note per stay. */
  canBeAdmission: boolean
}

function NoteForm({ residentId, stay, today, canBeAdmission }: NoteFormProps) {
  const { call } = useSession()
  const navigate = useNavigate()
  const backTo = `/residents/${residentId}`
  const form = useRecordForm({
    initial: {
      kind: 'day',
      day: stay.admittedOn > today ? stay.admittedOn : today,
      body: '',
    },
    check: (draft) => missing(draft, { day: 'Enter a day.', body: 'Write a note.' }),
    send: ({ kind, day, body }) =>
      call(
        createNote(residentId, {
          kind: kind as ResidentNoteKind,
          day: kind === 'admission' ? stay.admittedOn : day,
          body,
        }),
      ),
    onSaved: () => void navigate(backTo, { replace: true }),
  })

  return (
    <RecordForm form={form} cancelTo={backTo} saveLabel="Save note">
      {canBeAdmission && (
        <ChipsField form={form} name="kind" label="Kind of note" options={KINDS} />
      )}
      {form.draft.kind === 'day' && (
        <TextField
          form={form}
          name="day"
          type="date"
          label="Day"
          hint="The day it is about. It can be ahead, for an appointment."
        />
      )}
      <TextAreaField form={form} name="body" label="Note" note={NOTE_RULE} rows={5} />
    </RecordForm>
  )
}
