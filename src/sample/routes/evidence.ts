import type { EvidenceExport, EvidenceFile } from '@/api/planned'
import { dayRange, daysBetween, shortDay, type Day } from '@/lib/days'
import { entryName, subjectName } from '@/lib/obligations'
import { nameOf } from '@/lib/people'
import { count } from '@/lib/words'
import { Fields } from '@/sample/fields'
import { newId } from '@/sample/ids'
import { entriesUntil, housesOf, type Entry } from '@/sample/obligations'
import { indexPage } from '@/sample/picture'
import { assessmentsOf } from '@/sample/routes/care'
import { drillsOf } from '@/sample/routes/drills'
import { administratorsOnly, created, found, type Routes } from '@/sample/server'
import type { AssessmentRow, DocumentRow, Store } from '@/sample/store'
import { byId, documentView, entrySummary, named, residentName, staffName, today } from '@/sample/views'

/** What a file is on, in words, and everything it can be asked for by. */
interface Origin {
  about: string
  facilityIds: string[]
  staffIds?: string[]
  residentId?: string
  requirementIds?: string[]
}

const ABOUT = { inspection: 'Inspection', drill: 'Drill', incident: 'Incident', complaint: 'Complaint' }

/** The pack an administrator prepares when an inspector asks (D-034). */
export function evidenceRoutes(store: Store): Routes {
  /** Made packs, by id. The real API removes each one after 24 hours. */
  const packs = new Map<string, { title: string; files: EvidenceFile[] }>()

  function originOf({ owner }: DocumentRow, entries: Entry[]): Origin | null {
    const [kind, ...rest] = owner.split(':')
    const id = rest.join(':')
    const house = (facilityId: string, about: string): Origin => ({
      about: `${about}, ${named(store.facilities, facilityId).name}`,
      facilityIds: [facilityId],
    })
    const onEntries = (used: Entry[]) => used.map(({ requirement }) => requirement.id)

    switch (kind) {
      case 'staff':
        return {
          about: nameOf(staffName(store, id)),
          facilityIds: housesOf(store, id, today()),
          staffIds: [id],
        }
      case 'resident':
        return ofResident(id)
      case 'assessment':
        return ofAssessment(byId(store.assessments, id), entries)
      case 'entry': {
        const entry = entries.find(({ key }) => key === id)
        if (!entry) return null
        const summary = entrySummary(store, entry)

        return {
          about: `${entryName(summary)}: ${subjectName(summary)}`,
          facilityIds: entry.facilityIds,
          staffIds: entry.staffMemberId ? [entry.staffMemberId] : [],
          residentId: entry.residentId ?? undefined,
          requirementIds: [entry.requirement.id],
        }
      }
      case 'inspection': {
        const row = byId(store.inspections, id)
        const used = entries.filter(({ key }) => store.proofs.get(key) === id)

        return row.voided
          ? null
          : { ...house(row.facilityId, row.subject), requirementIds: onEntries(used) }
      }
      case 'drill': {
        const row = byId(store.drills, id)
        const { facilityId, name } = byId(store.shifts, row.shiftId)
        const used = entries.filter((entry) => drillsOf(store, entry).includes(row))

        return row.voided
          ? null
          : {
              ...house(facilityId, `${ABOUT.drill} of ${shortDay(row.heldOn)}, ${name} shift`),
              requirementIds: onEntries(used),
            }
      }
      case 'incident': {
        const row = byId(store.incidents, id)

        return row.voided ? null : house(row.facilityId, ABOUT.incident)
      }
      case 'complaint': {
        const row = byId(store.complaints, id)

        return row.voided ? null : house(row.facilityId, ABOUT.complaint)
      }
      case 'training': {
        const row = byId(store.trainings, id)
        const staffIds = row.participantIds
        const facilityIds = staffIds.flatMap((person) => housesOf(store, person, row.heldOn))

        return row.voided ? null : { about: row.name, facilityIds, staffIds }
      }
      case 'license': {
        const row = byId(store.licenses, id)

        return row.voided ? null : house(row.facilityId, row.name)
      }
      case 'closure': {
        const row = byId(store.houseStatuses, id)

        return row.voided ? null : house(row.facilityId, 'Open or closed')
      }
      // Warnings and probation letters are never part of a pack.
      default:
        return null
    }
  }

  function ofResident(residentId: string): Origin {
    const facilityIds = store.stays
      .filter((stay) => stay.residentId === residentId)
      .map(({ facilityId }) => facilityId)

    return { about: nameOf(residentName(store, residentId)), facilityIds, residentId }
  }

  function ofAssessment(row: AssessmentRow, entries: Entry[]): Origin | null {
    if (row.voided) return null
    const origin = ofResident(row.residentId)
    const used = entries.filter((entry) => assessmentsOf(store, entry).includes(row))

    return {
      ...origin,
      about: `Assessment: ${origin.about}`,
      requirementIds: used.map(({ requirement }) => requirement.id),
    }
  }

  function filesFor(values: Record<string, unknown>): { title: string; files: EvidenceFile[] } {
    const fields = new Fields(values)
    const scope = fields.oneOf(
      'scope',
      ['facility', 'staff', 'resident', 'requirement'],
      'Choose what the pack is about.',
    )
    const id = fields.text('id')
    const from = fields.day('from')
    const to = fields.day('to')
    if (from && to && to < from) fields.reject('to', 'The last day is before the first one.')
    fields.check()

    const subject = {
      facility: () => named(store.facilities, id).name,
      staff: () => nameOf(staffName(store, id)),
      resident: () => nameOf(residentName(store, id)),
      requirement: () => named(store.requirements, id).name,
    }[scope]()
    const entries = entriesUntil(store, to > today() ? to : today(), today())
    const files = store.documents
      .filter((row) => !row.voided && isWithin(dayOf(row), from, to))
      .flatMap((row) => {
        const origin = originOf(row, entries)
        const asked =
          origin &&
          {
            facility: () => origin.facilityIds.includes(id),
            staff: () => origin.staffIds?.includes(id) === true,
            resident: () => origin.residentId === id,
            requirement: () => origin.requirementIds?.includes(id) === true,
          }[scope]()

        return asked ? [{ document: documentView(store, row), about: origin.about, day: dayOf(row) }] : []
      })
      .sort((a, b) => b.day.localeCompare(a.day))
      .map(({ document, about }) => ({ document, about }))

    return { title: `${subject}, ${dayRange(from, to)}`, files }
  }

  return {
    'GET /api/evidence-files': administratorsOnly(
      ({ query }) => filesFor(Object.fromEntries(query)).files,
    ),
    'POST /api/evidence-exports': administratorsOnly(({ body }) => {
      const pack = filesFor(body)
      const id = newId()
      packs.set(id, pack)
      const answer: EvidenceExport = {
        id,
        fileCount: pack.files.length,
        expiresAt: new Date(Date.now() + 24 * 3_600_000).toISOString(),
      }

      return created(answer)
    }),
    'GET /api/evidence-exports/:id/content': administratorsOnly(({ params }) => {
      const { title, files } = found(packs.get(params.id))

      return indexPage(
        [`For: ${title}`, `Prepared on ${shortDay(today())}. ${count(files.length, 'file')}.`],
        files.map(({ document, about }) => `${document.type.name}: ${about}`),
      )
    }),
  }
}

/** The day a file is about: the date on the paper, or the day it was added. */
function dayOf({ documentDate, uploadedAt }: DocumentRow): Day {
  return documentDate ?? uploadedAt.slice(0, 10)
}

function isWithin(day: Day, from: Day, to: Day): boolean {
  return daysBetween(from, day) >= 0 && daysBetween(day, to) >= 0
}
