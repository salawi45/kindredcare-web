import { useState } from 'react'
import { useParams } from 'react-router'
import type { Failure } from '@/api/client'
import { listFacilities } from '@/api/facilities'
import type { ShiftAssignment, ShiftPlan } from '@/api/planned'
import { createShiftAssignment, getShiftPlan, updateShiftAssignment } from '@/api/schedule'
import { listStaff, type StaffMember } from '@/api/staff'
import { CardRows, CardSection, CardText, Loaded } from '@/components/CardSection'
import { ConfirmAction } from '@/components/ConfirmAction'
import { FailureNotice } from '@/components/FailureNotice'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { RecordForm, SelectField } from '@/components/RecordForm'
import { Tag } from '@/components/Tag'
import { Button } from '@/components/ui/button'
import { ChipFilter } from '@/components/ui/chip-filter'
import { ShiftResidentsCard } from '@/features/schedule/ShiftResidentsCard'
import { otherHouse, peopleToAdd } from '@/features/schedule/words'
import { together, useLoad } from '@/hooks/useLoad'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { useSubmit } from '@/hooks/useSubmit'
import { longDay } from '@/lib/days'
import { hoursOf } from '@/lib/hours'
import { nameOf } from '@/lib/people'
import { factsOf, isThere } from '@/lib/schedule'
import { count } from '@/lib/words'

const MESSAGES = { 'not-found': 'This shift was not found.' }

/** One shift on one day: who is on it, who came, and who looks after whom. */
export function ShiftPage() {
  const { facilityId = '', day = '', shiftId = '' } = useParams()
  const plan = useLoad(getShiftPlan(facilityId, day, shiftId))
  const load = together(plan, useLoad(listStaff()), useLoad(listFacilities()))
  const loaded = plan.result?.ok ? plan.result.data : null

  return (
    <>
      <PageTop
        title="Shift"
        heading={loaded ? `${loaded.shift.name} shift` : undefined}
        detail={
          loaded && `${loaded.facility.name}, ${longDay(loaded.day)}, ${hoursOf(loaded.shift)}`
        }
      >
        <ButtonLink to={`/schedule?house=${facilityId}&day=${day}`}>Back to the week</ButtonLink>
      </PageTop>
      <Loaded load={load} messages={MESSAGES}>
        {([shiftPlan, staff]) => (
          <>
            <Facts plan={shiftPlan} />
            <PeopleCard plan={shiftPlan} staff={staff} onChanged={plan.replace} />
            <ShiftResidentsCard plan={shiftPlan} onChanged={plan.replace} />
          </>
        )}
      </Loaded>
    </>
  )
}

function Facts({ plan }: { plan: ShiftPlan }) {
  const facts = factsOf(plan)
  if (facts.length === 0) return null

  return (
    <ul className="flex flex-wrap gap-2">
      {facts.map((fact) => (
        <li key={fact}>
          <Tag tone="strong">
            {fact.startsWith('No current') ? `${fact} on this shift` : fact}
          </Tag>
        </li>
      ))}
    </ul>
  )
}

interface PeopleCardProps {
  plan: ShiftPlan
  staff: StaffMember[]
  onChanged: (plan: ShiftPlan) => void
}

function PeopleCard({ plan, staff, onChanged }: PeopleCardProps) {
  const { call } = useSession()
  const { people, started, shift, day, facility } = plan
  const replaceable = people.filter(
    ({ id, worked }) =>
      worked === false && !people.some(({ replacesId }) => replacesId === id),
  )
  const groups = peopleToAdd(staff, plan, facility)
  const form = useRecordForm({
    initial: { staffMemberId: '', replacesId: '' },
    check: (draft) => missing(draft, { staffMemberId: 'Choose a staff member.' }),
    send: ({ staffMemberId, replacesId }) =>
      call(
        createShiftAssignment({
          facilityShiftId: shift.id,
          worksOn: day,
          staffMemberId,
          replacesId: replaceable.some(({ id }) => id === replacesId) ? replacesId : null,
        }),
      ),
    onSaved: (next) => {
      onChanged(next)
      return 'staying'
    },
  })

  function chooseReplacement(assignment: ShiftAssignment) {
    form.set('replacesId', assignment.id)
    const field = form.formRef.current?.elements.namedItem('staffMemberId')
    if (field instanceof HTMLElement) field.focus()
  }

  return (
    <CardSection title="People on this shift">
      {started && people.length > 0 && (
        <CardText>
          <p className="text-muted-foreground">
            This shift has started. Mark who worked, and add whoever came instead.
          </p>
        </CardText>
      )}
      {people.length === 0 ? (
        <CardText>Nobody yet.</CardText>
      ) : (
        <CardRows>
          {people.map((person) => (
            <PersonRow
              key={person.id}
              person={person}
              plan={plan}
              onChanged={onChanged}
              onReplace={
                replaceable.includes(person) ? () => chooseReplacement(person) : undefined
              }
            />
          ))}
        </CardRows>
      )}
      <CardText>
        <h3 className="font-semibold">Add someone</h3>
        <RecordForm form={form} saveLabel="Add" workingLabel="Adding…" plain>
          <div className="grid gap-4 md:grid-cols-2">
            <SelectField
              form={form}
              name="staffMemberId"
              label="Staff member"
              placeholder="Choose one"
              options={[]}
              groups={groups}
            />
            {replaceable.length > 0 && (
              <SelectField
                form={form}
                name="replacesId"
                label="Instead of (optional)"
                placeholder="Nobody"
                options={replaceable.map(({ id, staffMember }) => ({
                  value: id,
                  label: nameOf(staffMember),
                }))}
              />
            )}
          </div>
        </RecordForm>
      </CardText>
    </CardSection>
  )
}

const WORKED = [
  { value: 'yes', label: 'Worked' },
  { value: 'no', label: 'Did not work' },
] as const

interface PersonRowProps {
  person: ShiftAssignment
  plan: ShiftPlan
  onChanged: (plan: ShiftPlan) => void
  /** Set for someone who did not work and whom nobody replaced yet. */
  onReplace?: () => void
}

function PersonRow({ person, plan, onChanged, onReplace }: PersonRowProps) {
  const { call } = useSession()
  const [working, submit] = useSubmit()
  const [failed, setFailed] = useState<{ failure: Failure; again: () => void } | null>(null)
  const { id, staffMember, positions, inactive, planned, worked, replacesId } = person
  const name = nameOf(staffMember)
  const replaced = plan.people.find((other) => other.id === replacesId)
  const residents = plan.residents.filter(({ shiftAssignmentId }) => shiftAssignmentId === id)
  const from = otherHouse(person, plan.facility.id)

  function mark(value: boolean) {
    if (working) return
    setFailed(null)
    void submit(
      () => call(updateShiftAssignment(id, { worked: value })),
      (result) => {
        if (result.ok) onChanged(result.data)
        else setFailed({ failure: result.failure, again: () => mark(value) })
      },
    )
  }

  return (
    <li className="space-y-3 px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-semibold">{name}</span>
            {inactive && <Tag tone="alert">Inactive</Tag>}
            {from && <Tag>{from}</Tag>}
            {replaced && <Tag>{`Instead of ${nameOf(replaced.staffMember)}`}</Tag>}
            {!planned && !replaced && <Tag>Added later</Tag>}
          </p>
          <p className="text-muted-foreground">
            {[
              positions.length > 0
                ? positions.map((position) => position.name).join(', ')
                : 'No position',
              isThere(person) && person.givesCare && count(residents.length, 'resident'),
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {plan.started && (
            <ChipFilter
              aria-label={`Did ${name} work?`}
              options={WORKED}
              // Neither is chosen until someone says so.
              value={(worked === null ? '' : worked ? 'yes' : 'no') as 'yes' | 'no'}
              onValueChange={(value) => mark(value === 'yes')}
            />
          )}
          {onReplace && (
            <Button variant="outline" onClick={onReplace}>
              {'Add a replacement '}
              <span className="sr-only">{`for ${name}`}</span>
            </Button>
          )}
          <ConfirmAction
            label="Take off"
            about={name}
            question={`Take ${name} off this shift?`}
            consequence={
              plan.started
                ? 'Do this only if they were never on it. If they were planned and did not come, choose "Did not work".'
                : 'The residents they look after have no caregiver until you choose one.'
            }
            confirmLabel="Take off"
            request={() => updateShiftAssignment(id, { voided: true })}
            onDone={(next) => {
              onChanged(next)
              return 'leaving'
            }}
          />
        </div>
      </div>
      {failed && <FailureNotice failure={failed.failure} onRetry={failed.again} />}
    </li>
  )
}
