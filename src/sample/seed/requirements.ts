import type {
  RequirementArea,
  RequirementRule,
  RequirementTarget,
  SourceClass,
} from '@/api/planned'
import { addDays, addMonths, daysBetween, firstDayOf, monthOf, type Day } from '@/lib/days'
import { idOf, pick } from '@/sample/ids'
import { entriesUntil, type Entry } from '@/sample/obligations'
import { ADMIN, AGENT } from '@/sample/seed/accounts'
import { addSampleDocument } from '@/sample/seed/documents'
import { documentTypeId, HOUSE_2 } from '@/sample/seed/houses'
import { residentId } from '@/sample/seed/residents'
import {
  CARE_POSITIONS,
  CPR,
  FIRST_AID,
  positionId,
  RENEWED_NOT_MARKED,
  staffId,
} from '@/sample/seed/staff'
import type { Store } from '@/sample/store'

interface Item {
  name: string
  description: string
  area: RequirementArea
  appliesTo: RequirementTarget
  rule: RequirementRule
  positionIds?: string[]
  documents?: string[]
  source: SourceClass
  citation?: string
}

/** Invented settings for real kinds of deadlines. None of them is validated. */
const ITEMS: Item[] = [
  // Each person
  { name: 'Background check', description: 'A criminal background check, even if there is a recent one.', area: 'personnel_file', appliesTo: 'staff', rule: { type: 'after_start', days: 7 }, documents: ['Background check'], source: 'regulation', citation: 'COMAR 10.07.14.19' },
  { name: 'Two reference checks', description: 'Two reference checks, each on its own form.', area: 'personnel_file', appliesTo: 'staff', rule: { type: 'after_start', days: 7 }, documents: ['Reference check'], source: 'facility_policy' },
  { name: 'New-hire registry', description: 'The new hire is reported to the state registry.', area: 'personnel_file', appliesTo: 'staff', rule: { type: 'after_start', days: 20 }, source: 'state_form' },
  { name: 'Emergency orientation', description: 'The orientation checklist, signed on the first day.', area: 'personnel_file', appliesTo: 'staff', rule: { type: 'after_start', days: 1 }, documents: ['Orientation checklist'], source: 'regulation', citation: 'COMAR 10.07.14.47E(1)' },
  { name: 'CPR certificate', description: 'A current CPR certificate from a course with a hands-on part.', area: 'training', appliesTo: 'staff', rule: { type: 'until_expiry', certificationTypeId: CPR }, positionIds: CARE_POSITIONS, documents: ['Certificate'], source: 'regulation', citation: 'COMAR 10.07.14.19D' },
  { name: 'First aid certificate', description: 'A current first aid certificate.', area: 'training', appliesTo: 'staff', rule: { type: 'until_expiry', certificationTypeId: FIRST_AID }, positionIds: CARE_POSITIONS, documents: ['Certificate'], source: 'regulation', citation: 'COMAR 10.07.14.19B' },
  { name: 'Cognitive Impairment and Mental Health Training, 6 hours', description: 'Six hours for people who give personal care.', area: 'training', appliesTo: 'staff', rule: { type: 'after_start', days: 120 }, positionIds: CARE_POSITIONS, documents: ['Training certificate'], source: 'regulation', citation: 'COMAR 10.07.14.19H(1)' },
  { name: 'Cognitive Impairment and Mental Health, Annual Refresher', description: 'Two hours, every year.', area: 'training', appliesTo: 'staff', rule: { type: 'after_last', days: 365, firstDays: 485 }, positionIds: CARE_POSITIONS, documents: ['Training certificate'], source: 'regulation', citation: 'COMAR 10.07.14.19H(4)' },
  { name: 'Infection Control and Prevention, Annual', description: 'The yearly course, with its certificate.', area: 'training', appliesTo: 'staff', rule: { type: 'after_last', days: 365, firstDays: 14 }, documents: ['Training certificate'], source: 'regulation', citation: 'COMAR 10.07.14.19B(5)' },
  { name: 'Care skills check', description: 'Care skills shown to the delegating nurse.', area: 'training', appliesTo: 'staff', rule: { type: 'after_last', days: 365, firstDays: 10 }, positionIds: [...CARE_POSITIONS], documents: ['Competency form'], source: 'regulation', citation: 'COMAR 10.07.14.19C' },
  { name: 'TB screening', description: 'The yearly screening form.', area: 'staff_health', appliesTo: 'staff', rule: { type: 'after_last', days: 365, firstDays: 7 }, positionIds: [...CARE_POSITIONS, positionId('Assisted living manager'), positionId('Delegating nurse')], documents: ['TB screening'], source: 'regulation', citation: 'COMAR 10.07.14.19B' },
  { name: 'Physical exam', description: 'The health form, signed by a health professional.', area: 'staff_health', appliesTo: 'staff', rule: { type: 'after_start', days: 7 }, documents: ['Physical exam'], source: 'regulation', citation: 'COMAR 10.07.14.20' },
  { name: 'Performance review', description: 'The yearly review, with attendance.', area: 'personnel_file', appliesTo: 'staff', rule: { type: 'after_last', days: 365, firstDays: 90 }, source: 'regulation', citation: 'COMAR 10.07.14.20' },
  // Each house
  { name: 'Attendance', description: 'The payroll report of the month, compared with the schedule.', area: 'premises', appliesTo: 'facility', rule: { type: 'every', period: 'month' }, documents: ['Payroll report'], source: 'regulation', citation: 'COMAR 10.07.14.14D' },
  { name: 'Fire extinguishers checked', description: 'Every extinguisher checked and initialed.', area: 'premises', appliesTo: 'facility', rule: { type: 'every', period: 'month' }, documents: ['Check log'], source: 'county' },
  { name: 'Smoke alarms tested', description: 'Every smoke alarm tested.', area: 'premises', appliesTo: 'facility', rule: { type: 'every', period: 'month' }, documents: ['Check log'], source: 'facility_policy' },
  { name: 'Fire drill', description: 'One drill on each shift, every quarter.', area: 'drill', appliesTo: 'shift', rule: { type: 'every', period: 'quarter' }, documents: ['Signed drill page'], source: 'regulation', citation: 'COMAR 10.07.14.47E(2)' },
  { name: 'Disaster drill', description: 'One drill on each shift, every half year.', area: 'drill', appliesTo: 'shift', rule: { type: 'every', period: 'half_year' }, documents: ['Signed drill page'], source: 'regulation', citation: 'COMAR 10.07.14.47E(3)' },
  { name: 'Fire inspection', description: 'The yearly inspection by a licensed company.', area: 'premises', appliesTo: 'facility', rule: { type: 'after_last', days: 365, firstDays: 60 }, documents: ['Inspection report'], source: 'regulation', citation: 'COMAR 10.07.14.47B' },
  { name: 'County group home license', description: 'Apply to the county 60 days before the license ends.', area: 'license', appliesTo: 'facility', rule: { type: 'after_last', days: 365, firstDays: 75 }, documents: ['License or permit'], source: 'county' },
  { name: 'Emergency plan review', description: 'The plan reviewed, with or without a change.', area: 'premises', appliesTo: 'facility', rule: { type: 'yearly', month: 1, day: 15 }, documents: ['Emergency plan'], source: 'regulation', citation: 'COMAR 10.07.14.47C(6)' },
  { name: 'Quality meeting', description: 'The meeting of the manager and the delegating nurse.', area: 'premises', appliesTo: 'facility', rule: { type: 'every', period: 'half_year' }, documents: ['Quality meeting minutes'], source: 'regulation', citation: 'COMAR 10.07.14.13A(2)' },
  // Each resident
  { name: 'Service plan', description: 'Within 30 days of moving in, then reviewed every 6 months.', area: 'resident', appliesTo: 'resident', rule: { type: 'after_last', days: 182, firstDays: 30 }, documents: ['Service plan'], source: 'regulation', citation: 'COMAR 10.07.14.28' },
  { name: '45-day nurse visit', description: 'The delegating nurse sees the resident at the house.', area: 'resident', appliesTo: 'resident', rule: { type: 'after_last', days: 45, firstDays: 45 }, documents: ['Signed assessment'], source: 'regulation', citation: 'COMAR 10.07.14.21C' },
  { name: 'Assessment after a hospital stay', description: 'A new assessment within 48 hours of coming back.', area: 'resident', appliesTo: 'resident', rule: { type: 'after_return', days: 2 }, documents: ['Signed assessment'], source: 'regulation' },
  { name: 'Weekly care note', description: 'At least one care note written during the week.', area: 'resident', appliesTo: 'resident', rule: { type: 'every', period: 'week' }, source: 'regulation', citation: 'COMAR 10.07.14.29D' },
]

export function requirementId(name: string): string {
  return idOf('requirement', name)
}

export function seedRequirements(store: Store, today: Day): void {
  for (const item of ITEMS) {
    const weekly = item.rule.type === 'every' && item.rule.period === 'week'
    store.requirements.push({
      id: requirementId(item.name),
      name: item.name,
      description: item.description,
      area: item.area,
      appliesTo: item.appliesTo,
      rule: item.rule,
      positionIds: item.positionIds ?? [],
      facilityIds: [],
      documentTypeIds: (item.documents ?? []).map(documentTypeId),
      sourceClass: item.source,
      citation: item.citation ?? null,
      validatedBy: null,
      validatedOn: null,
      active: true,
      startsOn: weekly ? addDays(today, -28) : firstDayOf(monthOf(addMonths(today, -6))),
      countsFrom: null,
    })
  }

  markPastDone(store, today)
  markCertificatesDone(store, today)
}

/**
 * Someone marked each certificate entry done once the newer certificate was on the staff
 * record, on its effective date, except one renewal nobody marked yet (D-069).
 */
function markCertificatesDone(store: Store, today: Day): void {
  const entries = entriesUntil(store, addMonths(today, 36), today).filter(
    ({ key, requirement, newer, doneOn }) =>
      requirement.rule.type === 'until_expiry' &&
      newer !== null &&
      doneOn === null &&
      !key.endsWith(`|${RENEWED_NOT_MARKED}`),
  )
  for (const { key, dueOn, newer } of entries) {
    // The first one can't be done before the person started, nor any after today.
    const started = key.endsWith('|first') ? addDays(dueOn, -30) : ''
    const effective = newer!.issuedOn ?? today
    const latest = effective > started ? effective : started
    const doneOn = latest < today ? latest : today
    store.completions.push({
      id: idOf('completion', key),
      entry: key,
      doneOn,
      markedAt: `${doneOn}T18:45:00Z`,
      markedById: pick(2, key) === 0 ? AGENT : ADMIN,
      voided: null,
    })
    addSampleDocument(store, `entry:${key}`, 'Certificate', doneOn)
  }
}

/**
 * What was not done in time, so something is always late: item, subject, and for items that
 * repeat after the last time, by how many days.
 */
const FORGOTTEN = new Map<string, number>(
  (
    [
      ['Emergency orientation', staffId(14), 0],
      ['Performance review', staffId(7), 7],
      ['TB screening', staffId(7), 3],
      ['Infection Control and Prevention, Annual', staffId(8), 10],
      ['Fire extinguishers checked', HOUSE_2, 0],
      ['45-day nurse visit', residentId(4), 3],
      ['Service plan', residentId(11), 6],
      ['Weekly care note', residentId(6), 0],
      ['Weekly care note', residentId(12), 0],
    ] as const
  ).map(([item, subject, days]) => [`${requirementId(item)}|${subject}`, days]),
)

/**
 * Marks as done what a careful house would have done by now, and some of what is due soon.
 * One round at a time, because being done moves the next date of the items that repeat.
 */
function markPastDone(store: Store, today: Day): void {
  for (let round = 0; round < 60; round++) {
    const entries = entriesUntil(store, addDays(today, 20), today).filter(
      ({ doneOn, requirement }) => doneOn === null && requirement.rule.type !== 'until_expiry',
    )
    const days = entries.map((entry) => doneDayOf(entry, entries, today))
    if (days.every((day) => day === null)) return

    entries.forEach(({ key, requirement }, index) => {
      const doneOn = days[index]
      if (doneOn === null) return
      store.completions.push({
        id: idOf('completion', key),
        entry: key,
        doneOn,
        markedAt: `${doneOn}T18:45:00Z`,
        markedById: pick(2, key) === 0 && requirement.area !== 'staff_health' ? AGENT : ADMIN,
        voided: null,
      })
      const type = store.documentTypes.find(({ id }) => id === requirement.documentTypeIds[0])
      // Some are done with nothing attached: the entry says so.
      if (type && pick(7, key) > 0) addSampleDocument(store, `entry:${key}`, type.name, doneOn)
    })
  }
}

/** The day an open entry was done, or null to leave it open. */
function doneDayOf(entry: Entry, open: Entry[], today: Day): Day | null {
  const { key, dueOn, requirement } = entry
  const { rule } = requirement
  const subject = key.split('|').slice(0, 2).join('|')
  const late = FORGOTTEN.get(subject)

  if (dueOn >= today) {
    // The payroll report of a month exists only once the month is over.
    if (requirement.id === requirementId('Attendance')) return null
    if (rule.type === 'after_return') return null
    if (late !== undefined || rule.type === 'after_last' || pick(5, key) >= 2) return null

    return addDays(today, -pick(3, key))
  }
  if (late !== undefined && rule.type === 'after_last') {
    if (dueOn === addDays(today, -late)) return null
    // Done on the day that makes the next one late by the right number of days.
    const target = addDays(today, -late - rule.days)
    if (Math.abs(daysBetween(target, dueOn)) <= Math.min(90, rule.days / 2)) return target
  } else if (late !== undefined) {
    // Only the latest one is left open.
    const laterOne = open.some(
      (other) => other.key.startsWith(`${subject}|`) && other.dueOn > dueOn && other.dueOn < today,
    )
    if (!laterOne) return null
  }

  // Not before the return it follows.
  if (rule.type === 'after_return') return addDays(dueOn, -1)

  return addDays(dueOn, -(rule.type === 'every' ? 1 + pick(3, key) : 2 + pick(9, key)))
}
