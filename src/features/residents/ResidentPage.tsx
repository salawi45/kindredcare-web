import { useLocation, useParams } from 'react-router'
import { listAssessments } from '@/api/assessments'
import { listContacts } from '@/api/contacts'
import { listDocuments } from '@/api/documents'
import { listFacilities } from '@/api/facilities'
import { listHospitalStays } from '@/api/hospitalStays'
import { listNotes } from '@/api/notes'
import { listObligationsOf } from '@/api/obligations'
import { listRoomAssignments } from '@/api/occupancy'
import { listRooms } from '@/api/rooms'
import { getResident, type Resident } from '@/api/residents'
import { Loaded } from '@/components/CardSection'
import { Detail, Details } from '@/components/Details'
import { DueCard } from '@/components/DueCard'
import { FilesCard } from '@/components/FilesCard'
import { Notice } from '@/components/Notice'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { Tag } from '@/components/Tag'
import { AssessmentsCard } from '@/features/residents/AssessmentsCard'
import { ContactsCard } from '@/features/residents/ContactsCard'
import { HospitalStaysCard } from '@/features/residents/HospitalStaysCard'
import type { NotSaved } from '@/features/residents/NewResidentPage'
import { NotesCard } from '@/features/residents/NotesCard'
import { StayCard } from '@/features/residents/StayCard'
import { RESIDENT_MESSAGES } from '@/features/residents/words'
import { useLoad } from '@/hooks/useLoad'
import { longDate } from '@/lib/days'
import { shows } from '@/lib/features'
import { todayAt } from '@/lib/houses'
import { nameOf } from '@/lib/people'

const NOT_SAVED: Record<NotSaved['notSaved'], string> = {
  room: "They were added, but the room couldn't be saved. Choose it again with Change room.",
  note: "They were added, but the admission note couldn't be saved. Write it again below.",
}

export function ResidentPage() {
  const { id = '' } = useParams()
  const state = useLocation().state as NotSaved | null
  // Everything is asked for at the same time, so a tablet waits once.
  const resident = useLoad(getResident(id))
  const houses = useLoad(listFacilities())
  const rooms = useLoad(shows('rooms-and-beds') ? listRoomAssignments(id) : null)
  const contacts = useLoad(shows('contacts') ? listContacts(id) : null)
  const notes = useLoad(shows('notes') ? listNotes(id) : null)
  const files = useLoad(shows('files') ? listDocuments('residents', id) : null)
  const due = useLoad(shows('due') ? listObligationsOf({ residentId: id }) : null)
  const hospitalStays = useLoad(shows('care') ? listHospitalStays(id) : null)
  const assessments = useLoad(shows('care') ? listAssessments(id) : null)
  const person = resident.result?.ok ? resident.result.data : null
  const house = person?.openStay?.facility
  const houseRooms = useLoad(house && shows('rooms-and-beds') ? listRooms(house.id) : null)
  const isAway =
    hospitalStays.result?.ok && hospitalStays.result.data.some(({ returnedOn }) => !returnedOn)
  const today = todayAt(houses.result?.ok ? houses.result.data : [], house?.id)

  return (
    <>
      <PageTop
        title="Resident"
        heading={person ? nameOf(person) : undefined}
        tags={
          <>
            {person && person.openStay === null && <Tag>Past resident</Tag>}
            {isAway && <Tag tone="strong">At the hospital</Tag>}
          </>
        }
      >
        {person && <ButtonLink to={`/residents/${id}/edit`}>Edit</ButtonLink>}
      </PageTop>
      <Loaded load={resident} messages={RESIDENT_MESSAGES}>
        {(loaded) => (
          <>
            {state?.notSaved && <Notice>{NOT_SAVED[state.notSaved]}</Notice>}
            <PersonDetails resident={loaded} />
            <div className="grid items-start gap-5 lg:grid-cols-2">
              <div className="min-w-0 space-y-5">
                <StayCard
                  resident={loaded}
                  rooms={rooms.result?.ok ? rooms.result.data : null}
                  houseRooms={houseRooms.result?.ok ? houseRooms.result.data : []}
                  today={today}
                />
                {shows('care') && <HospitalStaysCard resident={loaded} load={hospitalStays} />}
                {shows('contacts') && <ContactsCard residentId={id} load={contacts} />}
                {shows('due') && <DueCard load={due} />}
              </div>
              <div className="min-w-0 space-y-5">
                {shows('notes') && (
                  <NotesCard resident={loaded} load={notes} onChanged={notes.replace} />
                )}
                {shows('care') && <AssessmentsCard residentId={id} load={assessments} />}
                {shows('files') && (
                  <FilesCard load={files} addTo={`/residents/${id}/files/new`} />
                )}
              </div>
            </div>
          </>
        )}
      </Loaded>
    </>
  )
}

function PersonDetails({ resident }: { resident: Resident }) {
  const { firstName, lastName, preferredName, dateOfBirth } = resident

  return (
    <Details>
      <Detail label="Name">{`${firstName} ${lastName}`}</Detail>
      {preferredName && <Detail label="Preferred name">{preferredName}</Detail>}
      <Detail label="Date of birth">{longDate(dateOfBirth)}</Detail>
    </Details>
  )
}
