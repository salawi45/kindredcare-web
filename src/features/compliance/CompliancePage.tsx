import { useState } from 'react'
import { listFacilities, type Facility } from '@/api/facilities'
import { listObligations } from '@/api/obligations'
import type { ObligationState, ObligationSummary } from '@/api/planned'
import { Loaded } from '@/components/CardSection'
import { FormField } from '@/components/FormField'
import { HouseFilter } from '@/components/HouseFilter'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { RowLink, RowList } from '@/components/RowLink'
import { StateTag } from '@/components/StateTag'
import { Stepper } from '@/components/Stepper'
import { Button } from '@/components/ui/button'
import { ChipFilter } from '@/components/ui/chip-filter'
import { NativeSelect } from '@/components/ui/native-select'
import { useChoices } from '@/hooks/useChoices'
import { useLoad } from '@/hooks/useLoad'
import { isMonth, longMonth, monthOf, moveMonth } from '@/lib/days'
import { todayAt } from '@/lib/houses'
import { entryName, STATE_LABELS, subjectName, whenText } from '@/lib/obligations'
import { byLastName, calledName } from '@/lib/people'
import { count, listOf } from '@/lib/words'

export function CompliancePage() {
  const houses = useLoad(listFacilities())

  return (
    <>
      <PageTop title="Compliance">
        <ButtonLink to="/compliance/items">Items</ButtonLink>
        <ButtonLink to="/compliance/inspections">Inspection log</ButtonLink>
      </PageTop>
      <Loaded load={houses}>{(loaded) => <Month houses={loaded} />}</Loaded>
    </>
  )
}

function Month({ houses }: { houses: Facility[] }) {
  const { chosen, choose } = useChoices()
  const house = chosen('house')
  const thisMonth = monthOf(todayAt(houses, house))
  const asked = chosen('month')
  const month = asked && isMonth(asked) ? asked : thisMonth
  const load = useLoad(listObligations(month, house ?? undefined))
  const goTo = (next: string) => choose({ month: next === thisMonth ? null : next })

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <HouseFilter
          houses={houses}
          value={house}
          onChange={(id) => choose({ house: id })}
          withAll
        />
        <div className="flex flex-wrap items-center gap-2">
          <Stepper
            unit="month"
            onPrevious={() => goTo(moveMonth(month, -1))}
            onNext={() => goTo(moveMonth(month, 1))}
          >
            <p aria-live="polite" className="min-w-44 text-center font-semibold">
              {longMonth(month)}
            </p>
          </Stepper>
          {month !== thisMonth && (
            <Button variant="ghost" onClick={() => goTo(thisMonth)}>
              This month
            </Button>
          )}
        </div>
      </div>
      <Loaded load={load}>
        {(entries) => (
          <Entries
            // The page starts at its first rows again when it shows something else.
            key={`${month} ${house}`}
            entries={entries}
            allHouses={house === null}
            month={month}
          />
        )}
      </Loaded>
    </>
  )
}

const STATES: ObligationState[] = ['overdue', 'due', 'upcoming', 'done']
const ALL = 'all'
const LOCATIONS = 'locations'
/** How many rows show before "Show all". */
const FIRST = 30

interface EntriesProps {
  entries: ObligationSummary[]
  allHouses: boolean
  month: string
}

function Entries({ entries, allHouses, month }: EntriesProps) {
  const { chosen, choose } = useChoices()
  const [all, setAll] = useState(false)
  const people = subjectsOf(entries)
  const askedFor = chosen('for')
  // Someone with nothing in this month is not in its list.
  const who =
    askedFor === LOCATIONS || people.some(({ options }) => options.some(({ id }) => id === askedFor))
      ? askedFor
      : null
  const state = STATES.find((value) => value === chosen('state')) ?? null
  const ofWho = entries.filter((entry) => who === null || subjectId(entry) === who)
  const inState = (value: ObligationState) => ofWho.filter((entry) => entry.state === value)
  const shown = (state ? [state] : STATES).flatMap(inState)
  const rows = all ? shown : shown.slice(0, FIRST)

  return (
    <>
      <div className="max-w-md">
        <FormField label="For">
          {(control) => (
            <NativeSelect
              {...control}
              value={who ?? ''}
              onChange={(event) => {
                setAll(false)
                choose({ for: event.target.value })
              }}
            >
              <option value="">Everyone, and the locations</option>
              <option value={LOCATIONS}>The locations only</option>
              {people.map(({ label, options }) => (
                <optgroup key={label} label={label}>
                  {options.map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </NativeSelect>
          )}
        </FormField>
      </div>
      <p role="status" className="text-xl font-semibold">
        {ofWho.length === 0
          ? `Nothing is due in ${longMonth(month)}.`
          : `${inState('done').length} of ${count(ofWho.length, 'item')} done`}
      </p>
      {ofWho.length > 0 && (
        <>
          <ChipFilter
            aria-label="State"
            options={[
              { value: ALL, label: `All ${ofWho.length}` },
              ...STATES.map((value) => ({
                value,
                label: `${STATE_LABELS[value]} ${inState(value).length}`,
              })),
            ]}
            value={state ?? ALL}
            onValueChange={(value) => {
              setAll(false)
              choose({ state: value === ALL ? null : value })
            }}
          />
          {rows.length === 0 ? (
            <p>None in this list.</p>
          ) : (
            <RowList>
              {rows.map((entry) => (
                <li key={entry.id}>
                  <RowLink
                    to={`/compliance/entries/${entry.id}`}
                    title={entryName(entry)}
                    detail={[forWhom(entry, allHouses), whenText(entry)].join(' · ')}
                    tags={<StateTag state={entry.state} />}
                  />
                </li>
              ))}
            </RowList>
          )}
          {rows.length < shown.length && (
            <Button variant="outline" onClick={() => setAll(true)}>
              {`Show all ${shown.length}`}
            </Button>
          )}
        </>
      )}
    </>
  )
}

function subjectId({ subject }: ObligationSummary): string {
  return subject.staffMember?.id ?? subject.resident?.id ?? LOCATIONS
}

/** "Omar Specimen, House I" when both houses are on the screen. */
function forWhom(entry: ObligationSummary, allHouses: boolean): string {
  const { subject, facilities } = entry
  const ofPerson = subject.staffMember !== null || subject.resident !== null
  const houses = allHouses && ofPerson ? listOf(facilities.map(({ name }) => name)) : ''

  return [subjectName(entry), houses].filter(Boolean).join(', ')
}

/** Everyone with an entry in the list, staff then residents. */
function subjectsOf(entries: ObligationSummary[]) {
  const staff = new Map(
    entries.flatMap(({ subject: { staffMember } }) =>
      staffMember ? [[staffMember.id, staffMember]] : [],
    ),
  )
  const residents = new Map(
    entries.flatMap(({ subject: { resident } }) => (resident ? [[resident.id, resident]] : [])),
  )

  return [
    { label: 'Staff', people: [...staff.values()] },
    { label: 'Residents', people: [...residents.values()] },
  ]
    .map(({ label, people }) => ({
      label,
      options: people.sort(byLastName).map((person) => ({ id: person.id, name: calledName(person) })),
    }))
    .filter(({ options }) => options.length > 0)
}
