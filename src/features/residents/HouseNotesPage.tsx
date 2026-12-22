import { Link } from 'react-router'
import { listFacilities, type Facility } from '@/api/facilities'
import { listHouseNotes } from '@/api/notes'
import type { HouseNote } from '@/api/planned'
import { Loaded } from '@/components/CardSection'
import { HouseFilter } from '@/components/HouseFilter'
import { PageTop } from '@/components/PageTop'
import { DayStepper } from '@/components/Stepper'
import { Tag } from '@/components/Tag'
import { cardClassName } from '@/components/ui/card'
import { inlineLinkClassName } from '@/components/ui/control'
import { useChoices } from '@/hooks/useChoices'
import { useLoad } from '@/hooks/useLoad'
import { isDay, longDay, momentText } from '@/lib/days'
import { chosenHouse, todayAt } from '@/lib/houses'
import { calledName } from '@/lib/people'
import { cn } from '@/lib/utils'
import { count } from '@/lib/words'

export function HouseNotesPage() {
  const houses = useLoad(listFacilities())

  return (
    <>
      <PageTop title="Notes of the day" />
      <Loaded load={houses}>
        {(loaded) =>
          loaded.length === 0 ? <p>There are no locations yet.</p> : <NotesOfDay houses={loaded} />
        }
      </Loaded>
    </>
  )
}

/** Every resident's notes about one day at one house, so a shift that starts sees them all. */
function NotesOfDay({ houses }: { houses: Facility[] }) {
  const { chosen, choose } = useChoices()
  const house = chosenHouse(houses, chosen('house'))!
  const today = todayAt(houses, house.id)
  const asked = chosen('day')
  const day = asked && isDay(asked) ? asked : today
  const load = useLoad(listHouseNotes(house.id, day))

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <HouseFilter houses={houses} value={house.id} onChange={(id) => choose({ house: id })} />
        <DayStepper
          day={day}
          today={today}
          onChange={(next) => choose({ day: next === today ? null : next })}
        />
      </div>
      <h2 className="text-xl font-semibold">{`${house.name}, ${longDay(day)}`}</h2>
      <Loaded load={load}>{(notes) => <NoteList notes={notes} />}</Loaded>
    </>
  )
}

function NoteList({ notes }: { notes: HouseNote[] }) {
  return (
    <>
      <p role="status" className="text-muted-foreground">
        {notes.length === 0 ? 'No notes for this day.' : count(notes.length, 'note')}
      </p>
      {notes.length > 0 && (
        <ul className={cn(cardClassName, 'divide-y')}>
          {notes.map((note) => (
            <li key={note.id} className="space-y-1.5 px-5 py-4">
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Link
                  to={`/residents/${note.resident.id}`}
                  className={cn(inlineLinkClassName, 'font-semibold')}
                >
                  {calledName(note.resident)}
                </Link>
                {note.kind === 'admission' && <Tag>Admission note</Tag>}
              </p>
              <p className="wrap-anywhere whitespace-pre-line">{note.body}</p>
              <p className="text-[0.9rem] text-muted-foreground wrap-anywhere">
                {`${note.writtenBy.email}, ${momentText(note.writtenAt)}`}
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
