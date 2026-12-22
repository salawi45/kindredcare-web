import type { ReactNode } from 'react'
import { useParams } from 'react-router'
import { listDocuments } from '@/api/documents'
import { listObligationsOf } from '@/api/obligations'
import { getFinalNote, getStaffMember, listWarnings, type StaffMember } from '@/api/staff'
import { listTrainings } from '@/api/trainings'
import { getUser, type User } from '@/api/users'
import { CardRow, CardRows, CardSection, CardText, Loaded } from '@/components/CardSection'
import { Detail, Details } from '@/components/Details'
import { DueCard } from '@/components/DueCard'
import { FilesCard } from '@/components/FilesCard'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { Tag } from '@/components/Tag'
import { FinalNoteCard, WarningsCard } from '@/features/staff/PrivateCards'
import { TrainingsCard } from '@/features/staff/TrainingsCard'
import {
  EDUCATION_LEVELS,
  expiryText,
  labelOf,
  periodText,
  STAFF_MESSAGES,
} from '@/features/staff/words'
import { useLoad } from '@/hooks/useLoad'
import { useSession } from '@/hooks/useSession'
import { shortDay } from '@/lib/days'
import { shows } from '@/lib/features'
import { nameOf } from '@/lib/people'

export function StaffMemberPage() {
  const { id = '' } = useParams()
  const { isAdministrator } = useSession()
  // An agent's page never asks for what only administrators see (D-068).
  const withPrivate = isAdministrator && shows('warnings')
  const staff = useLoad(getStaffMember(id))
  const files = useLoad(shows('files') ? listDocuments('staff-members', id) : null)
  const due = useLoad(shows('due') ? listObligationsOf({ staffMemberId: id }) : null)
  const trainings = useLoad(shows('records') ? listTrainings(id) : null)
  const warnings = useLoad(withPrivate ? listWarnings(id) : null)
  const finalNote = useLoad(withPrivate ? getFinalNote(id) : null)
  const person = staff.result?.ok ? staff.result.data : null
  const inactive = person?.status === 'separated'
  // Only administrators see which login it is, and change it (D-061).
  const accountId = isAdministrator ? (person?.accountId ?? null) : null
  const login = useLoad(accountId ? getUser(accountId) : null).result

  return (
    <>
      <PageTop
        title="Staff member"
        heading={person ? nameOf(person) : undefined}
        tags={inactive && <Tag>Inactive</Tag>}
      >
        {person && (
          <>
            <ButtonLink to={`/staff/${id}/edit`}>Edit</ButtonLink>
            {isAdministrator && (person.accountId !== null || !inactive) && (
              <ButtonLink to={`/staff/${id}/login`}>
                {person.accountId === null ? 'Link a login' : 'Change login'}
              </ButtonLink>
            )}
            <ButtonLink to={`/staff/${id}/inactive`}>
              {inactive ? 'Change last day' : 'Make inactive'}
            </ButtonLink>
          </>
        )}
      </PageTop>
      <Loaded load={staff} messages={STAFF_MESSAGES}>
        {(loaded) => (
          <>
            <WorkDetails person={loaded} login={login?.ok ? login.data : null} />
            <div className="grid items-start gap-5 lg:grid-cols-2">
              <div className="min-w-0 space-y-5">
                <AssignmentsCard
                  title="Positions"
                  empty="No position yet. What each position has to do can't be tracked without one."
                  items={loaded.positionAssignments.map((item) => ({
                    ...item,
                    // Leaving ends what someone still had, without changing what was recorded.
                    endedOn: item.endedOn ?? loaded.separationDate,
                    name: item.position.name,
                  }))}
                  base={`/staff/${id}/positions`}
                  addLabel="Add position"
                />
                <AssignmentsCard
                  title="Locations"
                  empty="No location yet."
                  items={loaded.facilityAssignments.map((item) => ({
                    ...item,
                    endedOn: item.endedOn ?? loaded.separationDate,
                    name: item.facility.name,
                  }))}
                  base={`/staff/${id}/houses`}
                  addLabel="Add location"
                />
                <CertificationsCard person={loaded} />
                <EducationCard person={loaded} />
                {shows('records') && <TrainingsCard load={trainings} />}
              </div>
              <div className="min-w-0 space-y-5">
                {shows('due') && <DueCard load={due} />}
                {shows('files') && <FilesCard load={files} addTo={`/staff/${id}/files/new`} />}
                {withPrivate && (
                  <WarningsCard staffId={id} load={warnings} onChanged={warnings.replace} />
                )}
                {withPrivate && loaded.separationDate !== null && (
                  <FinalNoteCard staffId={id} load={finalNote} />
                )}
              </div>
            </div>
          </>
        )}
      </Loaded>
    </>
  )
}

function WorkDetails({ person, login }: { person: StaffMember; login: User | null }) {
  const { workEmail, workPhone, hireDate, separationDate, accountId } = person
  let loginText = accountId ? 'Has a login' : 'None'
  if (login) loginText = login.active ? login.email : `${login.email}, deactivated`

  return (
    <Details>
      <Detail label="Work email">{workEmail ?? 'None recorded'}</Detail>
      <Detail label="Work phone">{workPhone ?? 'None recorded'}</Detail>
      <Detail label="Hire date">{shortDay(hireDate)}</Detail>
      {separationDate && <Detail label="Last day">{shortDay(separationDate)}</Detail>}
      <Detail label="Login">{loginText}</Detail>
    </Details>
  )
}

interface AssignmentsCardProps {
  title: string
  empty: string
  items: {
    id: string
    name: string
    startedOn: string
    endedOn: string | null
    current: boolean
  }[]
  /** The addresses of the pages that add and correct one. */
  base: string
  addLabel: string
}

/** Dated houses or positions: what they have now, then what they had. */
function AssignmentsCard({ title, empty, items, base, addLabel }: AssignmentsCardProps) {
  const latestFirst = [...items].sort(
    (a, b) => Number(b.current) - Number(a.current) || b.startedOn.localeCompare(a.startedOn),
  )

  return (
    <CardSection title={title} action={<ButtonLink to={`${base}/new`}>{addLabel}</ButtonLink>}>
      {items.length === 0 ? (
        <CardText>{empty}</CardText>
      ) : (
        <CardRows>
          {latestFirst.map(({ id, name, startedOn, endedOn, current }) => (
            <CardRow
              key={id}
              title={name}
              detail={periodText(startedOn, endedOn)}
              tags={!current && <Tag>{endedOn ? 'Ended' : 'Starts later'}</Tag>}
              action={<EditLink to={`${base}/${id}/edit`}>{name}</EditLink>}
            />
          ))}
        </CardRows>
      )}
    </CardSection>
  )
}

function CertificationsCard({ person }: { person: StaffMember }) {
  const base = `/staff/${person.id}/certifications`

  return (
    <CardSection
      title="Certifications"
      action={<ButtonLink to={`${base}/new`}>Add certification</ButtonLink>}
    >
      {person.certifications.length === 0 ? (
        <CardText>No certifications recorded.</CardText>
      ) : (
        <CardRows>
          {person.certifications.map((certification) => {
            const { id, type, issuedOn, expired } = certification
            return (
              <CardRow
                key={id}
                title={type.name}
                detail={
                  <>
                    <span className="block">
                      {issuedOn ? `Effective ${shortDay(issuedOn)}` : 'No effective date recorded'}
                    </span>
                    <span className={expired ? 'block font-semibold text-destructive' : 'block'}>
                      {expiryText(certification)}
                    </span>
                  </>
                }
                action={<EditLink to={`${base}/${id}/edit`}>{type.name}</EditLink>}
              />
            )
          })}
        </CardRows>
      )}
    </CardSection>
  )
}

function EducationCard({ person }: { person: StaffMember }) {
  const base = `/staff/${person.id}/education`

  return (
    <CardSection
      title="Education"
      action={<ButtonLink to={`${base}/new`}>Add education</ButtonLink>}
    >
      {person.education.length === 0 ? (
        <CardText>None recorded.</CardText>
      ) : (
        <CardRows>
          {person.education.map(({ id, level, institution }) => {
            const label = labelOf(EDUCATION_LEVELS, level)
            return (
              <CardRow
                key={id}
                title={label}
                detail={institution}
                action={<EditLink to={`${base}/${id}/edit`}>{label}</EditLink>}
              />
            )
          })}
        </CardRows>
      )}
    </CardSection>
  )
}

function EditLink({ to, children }: { to: string; children: string }): ReactNode {
  return (
    <ButtonLink to={to} about={children}>
      Edit
    </ButtonLink>
  )
}
