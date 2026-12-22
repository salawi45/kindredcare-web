import { useState } from 'react'
import type { Failure } from '@/api/client'
import type { ShiftPlan } from '@/api/planned'
import { assignShiftResidents } from '@/api/schedule'
import { CardSection, CardText } from '@/components/CardSection'
import { FailureNotice } from '@/components/FailureNotice'
import { Tag } from '@/components/Tag'
import { Button } from '@/components/ui/button'
import { ChipFilter } from '@/components/ui/chip-filter'
import { useSession } from '@/hooks/useSession'
import { useSubmit } from '@/hooks/useSubmit'
import { calledName, nameOf } from '@/lib/people'
import { isThere } from '@/lib/schedule'

const NOBODY = 'nobody'

interface ShiftResidentsCardProps {
  plan: ShiftPlan
  onChanged: (plan: ShiftPlan) => void
}

/** Which residents each caregiver looks after. One caregiver per resident (D-066). */
export function ShiftResidentsCard({ plan, onChanged }: ShiftResidentsCardProps) {
  const { call } = useSession()
  const [working, submit] = useSubmit()
  const [failed, setFailed] = useState<{ failure: Failure; again: () => void } | null>(null)
  const { facility, day, shift, residents } = plan
  const caregivers = plan.people.filter((person) => isThere(person) && person.givesCare)
  // Someone at the hospital needs no caregiver on this shift, and comes last.
  const inCare = residents.filter(({ atHospitalSince }) => atHospitalSince === null)
  const away = residents.filter(({ atHospitalSince }) => atHospitalSince !== null)
  const alone = inCare.filter(({ shiftAssignmentId }) => shiftAssignmentId === null)
  // Without a caregiver, there is nobody to give the others to yet.
  const shown = caregivers.length > 0 ? [...inCare, ...away] : away

  function assign(changes: { residentId: string; shiftAssignmentId: string | null }[]) {
    if (working) return
    setFailed(null)
    void submit(
      () => call(assignShiftResidents(facility.id, day, shift.id, changes)),
      (result) => {
        if (result.ok) onChanged(result.data)
        else setFailed({ failure: result.failure, again: () => assign(changes) })
      },
    )
  }

  /** Each one to whoever has the fewest residents at that point. */
  function shareOut() {
    const loads = caregivers.map(({ id }) => ({
      id,
      number: residents.filter(({ shiftAssignmentId }) => shiftAssignmentId === id).length,
    }))
    assign(
      alone.map(({ resident }) => {
        const [least] = loads.sort((a, b) => a.number - b.number)
        least.number += 1

        return { residentId: resident.id, shiftAssignmentId: least.id }
      }),
    )
  }

  return (
    <CardSection
      title="Who looks after whom"
      action={
        alone.length > 0 &&
        caregivers.length > 0 && (
          <Button variant="outline" onClick={shareOut}>
            {alone.length === inCare.length ? 'Share them out' : 'Share out the others'}
          </Button>
        )
      }
    >
      {failed && (
        <CardText>
          <FailureNotice failure={failed.failure} onRetry={failed.again} />
        </CardText>
      )}
      {residents.length === 0 && <CardText>Nobody lives here on this day.</CardText>}
      {inCare.length > 0 && caregivers.length === 0 && (
        <CardText>Add a caregiver to this shift first.</CardText>
      )}
      {shown.length > 0 && (
        <ul className="divide-y border-t">
          {shown.map(({ resident, room, atHospitalSince, shiftAssignmentId }) => (
            <li
              key={resident.id}
              className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3"
            >
              <p className="min-w-0">
                <span className="block font-semibold">{calledName(resident)}</span>
                <span className="block text-[0.95rem] text-muted-foreground">
                  {room ?? 'No room yet'}
                </span>
              </p>
              {atHospitalSince !== null ? (
                <Tag>At the hospital</Tag>
              ) : (
                <ChipFilter
                  aria-label={`Who looks after ${calledName(resident)}?`}
                  options={[
                    ...caregivers.map(({ id, staffMember }) => ({
                      value: id,
                      label: nameOf(staffMember),
                    })),
                    { value: NOBODY, label: 'Nobody' },
                  ]}
                  value={shiftAssignmentId ?? NOBODY}
                  onValueChange={(value) =>
                    assign([
                      {
                        residentId: resident.id,
                        shiftAssignmentId: value === NOBODY ? null : value,
                      },
                    ])
                  }
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </CardSection>
  )
}
