import { useState } from 'react'
import { voidNote } from '@/api/notes'
import type { ResidentNote } from '@/api/planned'
import type { Resident } from '@/api/residents'
import { CardSection, CardText, Loaded } from '@/components/CardSection'
import { ConfirmAction } from '@/components/ConfirmAction'
import { ButtonLink } from '@/components/PageTop'
import { Tag } from '@/components/Tag'
import { Button } from '@/components/ui/button'
import type { Load } from '@/hooks/useLoad'
import { momentText, weekdayAndDate } from '@/lib/days'

/** How many show before "Show all". */
const FIRST = 4

interface NotesCardProps {
  resident: Resident
  load: Load<ResidentNote[]>
  onChanged: (notes: ResidentNote[]) => void
}

export function NotesCard({ resident, load, onChanged }: NotesCardProps) {
  const [all, setAll] = useState(false)
  const { id, openStay } = resident

  return (
    <CardSection
      title="Notes"
      action={openStay && <ButtonLink to={`/residents/${id}/notes/new`}>Add note</ButtonLink>}
    >
      <Loaded load={load} inCard>
        {(notes) => (
          <>
            {openStay && !hasAdmissionNote(notes, openStay.id) && (
              <CardText>
                <p className="text-muted-foreground">This stay has no admission note.</p>
              </CardText>
            )}
            {notes.length === 0 && !openStay && <CardText>No notes.</CardText>}
            {notes.length > 0 && (
              <ul className="divide-y border-t">
                {(all ? notes : notes.slice(0, FIRST)).map((note) => (
                  <li key={note.id} className="space-y-2 px-5 py-4">
                    <NoteText note={note} />
                    <ConfirmAction
                      label="Remove"
                      about={`the note of ${weekdayAndDate(note.day)}`}
                      question="Remove this note?"
                      consequence="It leaves every list. A note is never changed: to correct one, remove it and write it again."
                      confirmLabel="Remove"
                      workingLabel="Removing…"
                      destructive
                      request={() => voidNote(id, note.id)}
                      onDone={(left) => {
                        onChanged(left)
                        return 'leaving'
                      }}
                    />
                  </li>
                ))}
              </ul>
            )}
            {!all && notes.length > FIRST && (
              <CardText>
                <Button variant="outline" onClick={() => setAll(true)}>
                  {`Show all ${notes.length} notes`}
                </Button>
              </CardText>
            )}
          </>
        )}
      </Loaded>
    </CardSection>
  )
}

function hasAdmissionNote(notes: ResidentNote[], stayId: string): boolean {
  return notes.some(({ kind, residencyId }) => kind === 'admission' && residencyId === stayId)
}

/** The day a note is about, its words, then who wrote it and when. */
export function NoteText({ note }: { note: ResidentNote }) {
  return (
    <>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-semibold">{weekdayAndDate(note.day)}</span>
        {note.kind === 'admission' && <Tag>Admission note</Tag>}
      </p>
      <p className="wrap-anywhere whitespace-pre-line">{note.body}</p>
      <p className="text-[0.9rem] text-muted-foreground wrap-anywhere">
        {`${note.writtenBy.email}, ${momentText(note.writtenAt)}`}
      </p>
    </>
  )
}
