import { Link, useParams } from 'react-router'
import { listFacilities, type Facility } from '@/api/facilities'
import { getObligation } from '@/api/obligations'
import type { Obligation } from '@/api/planned'
import { CardRow, CardRows, CardSection, Loaded } from '@/components/CardSection'
import { Detail, Details } from '@/components/Details'
import { Notice } from '@/components/Notice'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { StateTag } from '@/components/StateTag'
import { inlineLinkClassName } from '@/components/ui/control'
import { DoneCard } from '@/features/compliance/DoneCard'
import { EntryNotesCard } from '@/features/compliance/EntryNotesCard'
import { ProofCard } from '@/features/compliance/ProofCard'
import { ENTRY_MESSAGES, timingText, validationText } from '@/features/compliance/words'
import { together, useLoad } from '@/hooks/useLoad'
import { fromToday, longDate, monthOf } from '@/lib/days'
import { todayAt } from '@/lib/houses'
import { entryName, subjectName, whenText } from '@/lib/obligations'
import { listOf } from '@/lib/words'

/** One item, for one person or one house, for one period (D-046). */
export function EntryPage() {
  const { id = '' } = useParams()
  const entry = useLoad(getObligation(id))
  const load = together(entry, useLoad(listFacilities()))
  const loaded = entry.result?.ok ? entry.result.data : null

  return (
    <>
      <PageTop
        title="Compliance entry"
        heading={loaded ? entryName(loaded) : undefined}
        detail={loaded && `For ${subjectName(loaded)}`}
        tags={loaded && <StateTag state={loaded.state} />}
      >
        <ButtonLink to={loaded ? `/compliance?month=${monthOf(loaded.dueOn)}` : '/compliance'}>
          Back to the month
        </ButtonLink>
      </PageTop>
      <Loaded load={load} messages={ENTRY_MESSAGES}>
        {([obligation, houses]) => (
          <Entry entry={obligation} houses={houses} onChanged={entry.replace} />
        )}
      </Loaded>
    </>
  )
}

interface EntryProps {
  entry: Obligation
  houses: Facility[]
  onChanged: (entry: Obligation) => void
}

function Entry({ entry, houses, onChanged }: EntryProps) {
  const today = todayAt(houses, entry.facilities[0]?.id)

  return (
    <>
      <EntryDetails entry={entry} today={today} />
      {entry.restricted ? (
        <Notice>
          {entry.state === 'done'
            ? 'This is a medical paper of a staff member. Only administrators open its files.'
            : 'This is a medical paper of a staff member. Only administrators open its files and mark it done.'}
        </Notice>
      ) : (
        <>
          <ProofCard entry={entry} onChanged={onChanged} />
          <DoneCard entry={entry} today={today} onChanged={onChanged} />
          {entry.requirement.area !== 'staff_health' && (
            <EntryNotesCard entry={entry} onChanged={onChanged} />
          )}
        </>
      )}
      <OthersCard entry={entry} />
    </>
  )
}

function EntryDetails({ entry, today }: { entry: Obligation; today: string }) {
  const { requirement, subject, facilities, dueOn, doneOn } = entry
  const { staffMember, resident } = subject
  const person = staffMember
    ? `/staff/${staffMember.id}`
    : resident
      ? `/residents/${resident.id}`
      : null

  return (
    <Details>
      <Detail label="What is asked">{requirement.description}</Detail>
      <Detail label="For">
        {person ? (
          <Link to={person} className={inlineLinkClassName}>
            {subjectName(entry)}
          </Link>
        ) : (
          subjectName(entry)
        )}
        {person && facilities.length > 0 && `, ${listOf(facilities.map(({ name }) => name))}`}
      </Detail>
      <Detail label="Due">
        {`${longDate(dueOn)}${doneOn === null ? `, ${fromToday(dueOn, today)}` : ''}`}
      </Detail>
      <Detail label="How often">{timingText(requirement)}</Detail>
      <Detail label="Rule">
        <Link to={`/compliance/items/${requirement.id}`} className={inlineLinkClassName}>
          {requirement.citation ?? requirement.name}
        </Link>
        {`, ${validationText(requirement).replace(/^./, (letter) => letter.toLowerCase())}`}
      </Detail>
    </Details>
  )
}

/** The same item at other times. Each one is done on its own. */
function OthersCard({ entry: { others } }: { entry: Obligation }) {
  if (others.length === 0) return null

  return (
    <CardSection title="The same item at other times">
      <CardRows>
        {others.map((other) => (
          <CardRow
            key={other.id}
            to={`/compliance/entries/${other.id}`}
            title={other.period ?? whenText(other)}
            detail={other.period && whenText(other)}
            tags={<StateTag state={other.state} />}
          />
        ))}
      </CardRows>
    </CardSection>
  )
}
