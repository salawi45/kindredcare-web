import type { ObligationState } from '@/api/planned'
import {
  addDays,
  dayRange,
  daysBetween,
  firstDayOf,
  lastDayOf,
  longMonth,
  monthOf,
  moveMonth,
  weekStart,
  type Day,
  type Month,
} from '@/lib/days'
import type { CalendarPeriod } from '@/api/planned'
import type { CertificationRow, CompletionRow, RequirementRow, Store } from '@/sample/store'

/**
 * Works out every entry from the items, the people and the houses, each time it is asked.
 * Only what a person did is remembered: marking done, files, notes. So someone added during
 * a demo gets their entries at once, and nothing can disagree with the records.
 */
export interface Entry {
  /** Item, subject and period. The same words always mean the same entry. */
  key: string
  requirement: RequirementRow
  staffMemberId: string | null
  residentId: string | null
  shiftId: string | null
  facilityIds: string[]
  period: string | null
  dueOn: Day
  /** Someone marked it done. Nothing else does (D-069). */
  completion: CompletionRow | null
  doneOn: Day | null
  /** For an item that follows a certificate: the newer one it can be marked done with. */
  newer: CertificationRow | null
}

interface Subject {
  id: string
  /** Deadlines count from here. */
  startsOn: Day
  staffMemberId?: string
  residentId?: string
  shiftId?: string
  facilityIds: string[]
}

/** An entry is due soon from this many days before its date. */
const DUE_SOON_DAYS = 14

export function stateOf(entry: Entry, today: Day): ObligationState {
  if (entry.doneOn !== null) return 'done'
  if (entry.dueOn < today) return 'overdue'

  return daysBetween(today, entry.dueOn) <= DUE_SOON_DAYS ? 'due' : 'upcoming'
}

/** Every entry due up to a day. Someone who left keeps only what was done. */
export function entriesUntil(store: Store, until: Day, today: Day): Entry[] {
  const done = new Map(
    store.completions.filter(({ voided }) => voided === null).map((row) => [row.entry, row]),
  )

  const computed = store.requirements.flatMap((requirement) => {
    const entries = subjectsOf(store, requirement, today).flatMap(({ open, ...subject }) =>
      entriesFor(store, requirement, subject, done, until, today).filter(
        (entry) => entry.doneOn !== null || (open && requirement.active),
      ),
    )

    return entries.filter(({ dueOn }) => dueOn <= until)
  })
  const keys = new Set(computed.map(({ key }) => key))
  const past = store.pastEntries.filter(({ key, dueOn }) => !keys.has(key) && dueOn <= until)

  return [...computed, ...past]
}

/** The entries of a month: due in it, and the older ones still open unless it is ahead. */
export function entriesOfMonth(store: Store, month: Month, today: Day): Entry[] {
  const first = firstDayOf(month)

  return entriesUntil(store, lastDayOf(month), today).filter(
    ({ dueOn, doneOn }) =>
      dueOn >= first || (doneOn === null && dueOn < first && month <= monthOf(today)),
  )
}

/** Those of the same item, for the same person, resident, house or shift. */
export function isSameLine(a: Entry, b: Entry): boolean {
  const line = ({ key }: Entry) => key.split('|').slice(0, 2).join('|')

  return line(a) === line(b)
}

function subjectsOf(
  store: Store,
  requirement: RequirementRow,
  today: Day,
): (Subject & { open: boolean })[] {
  const houses = store.facilities.filter(
    ({ id, active }) =>
      active && (requirement.facilityIds.length === 0 || requirement.facilityIds.includes(id)),
  )
  const houseIds = houses.map(({ id }) => id)

  switch (requirement.appliesTo) {
    case 'facility':
      return houses.map(({ id }) => ({
        id,
        startsOn: requirement.startsOn,
        facilityIds: [id],
        open: true,
      }))
    case 'shift':
      return store.shifts
        .filter(({ facilityId, active }) => active && houseIds.includes(facilityId))
        .map(({ id, facilityId }) => ({
          id,
          startsOn: requirement.startsOn,
          shiftId: id,
          facilityIds: [facilityId],
          open: true,
        }))
    case 'staff':
      return store.staff
        .filter(({ id }) => holdsOneOf(store, id, requirement.positionIds, today))
        .map((person) => ({
          id: person.id,
          startsOn: person.hireDate,
          staffMemberId: person.id,
          facilityIds: housesOf(store, person.id, today),
          open: person.separationDate === null,
        }))
    case 'resident':
      return store.stays
        .filter(({ endedOn, facilityId }) => endedOn === null && houseIds.includes(facilityId))
        .map((stay) => ({
          id: stay.residentId,
          startsOn: stay.admittedOn,
          residentId: stay.residentId,
          facilityIds: [stay.facilityId],
          open: true,
        }))
  }
}

function holdsOneOf(store: Store, staffId: string, positionIds: string[], day: Day): boolean {
  return (
    positionIds.length === 0 ||
    store.positionAssignments.some(
      (row) =>
        row.staffMemberId === staffId &&
        positionIds.includes(row.targetId) &&
        row.startedOn <= day &&
        (row.endedOn === null || row.endedOn >= day),
    )
  )
}

/** The houses someone is assigned to on a day. */
export function housesOf(store: Store, staffId: string, day: Day): string[] {
  return store.houseAssignments
    .filter(
      (row) =>
        row.staffMemberId === staffId &&
        row.startedOn <= day &&
        (row.endedOn === null || row.endedOn >= day),
    )
    .map(({ targetId }) => targetId)
}

function entriesFor(
  store: Store,
  requirement: RequirementRow,
  subject: Subject,
  done: Map<string, CompletionRow>,
  until: Day,
  today: Day,
): Entry[] {
  const { rule, countsFrom } = requirement
  const prefix = `${requirement.id}|${subject.id}`
  // Someone who was here before the item was added starts on it that day.
  const startsOn =
    countsFrom !== null && countsFrom > subject.startsOn ? countsFrom : subject.startsOn

  function entry(part: string, dueOn: Day, period: string | null = null): Entry {
    const key = `${prefix}|${part}`
    const completion = done.get(key) ?? null

    return {
      key,
      requirement,
      staffMemberId: subject.staffMemberId ?? null,
      residentId: subject.residentId ?? null,
      shiftId: subject.shiftId ?? null,
      facilityIds: subject.facilityIds,
      period,
      dueOn,
      completion,
      doneOn: completion?.doneOn ?? null,
      newer: null,
    }
  }

  switch (rule.type) {
    case 'after_start':
      return [entry('once', addDays(startsOn, rule.days))]
    case 'once_on':
      return [entry('once', rule.dueOn)]
    case 'after_return':
      return store.hospitalStays.flatMap(({ id, stayId, returnedOn, voided }) => {
        const stay = store.stays.find((row) => row.id === stayId)
        const counts = !voided && returnedOn !== null && returnedOn >= startsOn
        if (!counts || stay?.residentId !== subject.residentId) return []

        return [entry(id, addDays(returnedOn, rule.days))]
      })
    case 'every': {
      const first = startsOn > requirement.startsOn ? startsOn : requirement.startsOn
      // A week opens when it starts. Longer periods can be looked at ahead.
      const last = rule.period === 'week' ? addDays(weekStart(today), 6) : until

      return periodsBetween(rule.period, first, last).map(({ to, label }) => entry(to, to, label))
    }
    case 'yearly': {
      const entries: Entry[] = []
      const from = startsOn > requirement.startsOn ? startsOn : requirement.startsOn
      for (let year = Number(from.slice(0, 4)); year <= Number(until.slice(0, 4)); year++) {
        const dueOn = `${year}-${String(rule.month).padStart(2, '0')}-${String(rule.day).padStart(2, '0')}`
        if (dueOn >= from) entries.push(entry(String(year), dueOn, String(year)))
      }

      return entries
    }
    case 'after_last': {
      const entries: Entry[] = []
      let dueOn = addDays(startsOn, rule.firstDays)
      for (let index = 0; ; index++) {
        const next = entry(`time ${index + 1}`, dueOn)
        entries.push(next)
        if (next.doneOn === null) return entries
        dueOn = addDays(next.doneOn, rule.days)
      }
    }
    case 'until_expiry': {
      // Only certificates with an expiry date can be followed.
      const held = store.certifications
        .filter(
          (row) =>
            row.staffMemberId === subject.staffMemberId &&
            row.typeId === rule.certificationTypeId &&
            row.expiresOn !== null,
        )
        .sort((a, b) => (a.expiresOn! < b.expiresOn! ? -1 : 1))
      const newerThan = (expiresOn: Day | null) =>
        held.find((row) => expiresOn === null || row.expiresOn! > expiresOn) ?? null

      // Recording a certificate opens its entry and closes none: a person marks each one
      // done, once a newer certificate is on the staff record (D-069).
      return [
        { ...entry('first', addDays(startsOn, 30)), newer: newerThan(null) },
        ...held.map((row) => ({
          ...entry(row.id, row.expiresOn!),
          newer: newerThan(row.expiresOn),
        })),
      ]
    }
  }
}

const MONTHS: Record<Exclude<CalendarPeriod, 'week'>, number> = {
  month: 1,
  quarter: 3,
  half_year: 6,
  year: 12,
}

/** The calendar periods from the one a day is in to the one another day is in. */
export function periodsBetween(
  period: CalendarPeriod,
  first: Day,
  last: Day,
): { from: Day; to: Day; label: string }[] {
  const periods: { from: Day; to: Day; label: string }[] = []
  if (period === 'week') {
    for (let from = weekStart(first); from <= last; from = addDays(from, 7)) {
      const to = addDays(from, 6)
      periods.push({ from, to, label: dayRange(from, to) })
    }

    return periods
  }

  const months = MONTHS[period]
  const start = monthOf(first)
  const inYear = (Number(start.slice(5)) - 1) % months
  for (let month = moveMonth(start, -inYear); firstDayOf(month) <= last; month = moveMonth(month, months)) {
    const year = month.slice(0, 4)
    const part = (Number(month.slice(5)) - 1) / months + 1
    periods.push({
      from: firstDayOf(month),
      to: lastDayOf(moveMonth(month, months - 1)),
      label: {
        month: longMonth(month),
        quarter: `Quarter ${part}, ${year}`,
        half_year: `${part === 1 ? 'January to June' : 'July to December'} ${year}`,
        year,
      }[period],
    })
  }

  return periods
}
