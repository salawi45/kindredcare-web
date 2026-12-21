import { addObligationNote, voidObligationNote } from '@/api/obligations'
import type { Obligation } from '@/api/planned'
import { CardSection, CardText } from '@/components/CardSection'
import { ConfirmAction } from '@/components/ConfirmAction'
import { RecordForm, TextAreaField } from '@/components/RecordForm'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { momentText } from '@/lib/days'

interface EntryNotesCardProps {
  entry: Obligation
  onChanged: (entry: Obligation) => void
}

/** A word on an entry, such as why the name on a paper is not the usual one (D-046). */
export function EntryNotesCard({ entry, onChanged }: EntryNotesCardProps) {
  const { call } = useSession()
  const form = useRecordForm({
    initial: { body: '' },
    check: (draft) => missing(draft, { body: 'Write a note.' }),
    send: ({ body }) => call(addObligationNote(entry.id, body)),
    onSaved: (next) => {
      onChanged(next)
      return 'staying'
    },
  })

  return (
    <CardSection title="Notes">
      {entry.notes.length > 0 && (
        <ul className="divide-y border-t">
          {entry.notes.map((note) => (
            <li key={note.id} className="space-y-2 px-5 py-4">
              <p className="wrap-anywhere whitespace-pre-line">{note.body}</p>
              <p className="text-[0.9rem] text-muted-foreground wrap-anywhere">
                {`${note.writtenBy.email}, ${momentText(note.writtenAt)}`}
              </p>
              <ConfirmAction
                label="Remove"
                about={`the note of ${momentText(note.writtenAt)}`}
                question="Remove this note?"
                consequence="It leaves the list. A note is never changed: to correct one, remove it and write it again."
                confirmLabel="Remove"
                workingLabel="Removing…"
                destructive
                request={() => voidObligationNote(entry.id, note.id)}
                onDone={(next) => {
                  onChanged(next)
                  return 'leaving'
                }}
              />
            </li>
          ))}
        </ul>
      )}
      <CardText>
        <RecordForm form={form} saveLabel="Add note" plain>
          <TextAreaField
            form={form}
            name="body"
            label="New note"
            hint="For example, why the name on a paper is not the usual one."
            note="Don't write anyone's name or anything about their health."
            rows={3}
          />
        </RecordForm>
      </CardText>
    </CardSection>
  )
}
