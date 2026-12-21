import type { RequirementRule } from '@/api/planned'
import { addMonths, firstDayOf, isDay, monthOf } from '@/lib/days'
import { Fields } from '@/sample/fields'
import { newId } from '@/sample/ids'
import { entriesUntil } from '@/sample/obligations'
import { requirementView } from '@/sample/routes/obligations'
import { created, type Routes } from '@/sample/server'
import type { RequirementRow, Store } from '@/sample/store'
import { byId, today } from '@/sample/views'

const AREAS = [
  'personnel_file',
  'training',
  'staff_health',
  'license',
  'premises',
  'drill',
  'resident',
] as const
const TARGETS = ['staff', 'facility', 'shift', 'resident'] as const
const SOURCES = ['regulation', 'state_form', 'county', 'facility_policy', 'agency_promise'] as const
const PERIODS = ['week', 'month', 'quarter', 'half_year', 'year'] as const

export function requirementRoutes(store: Store): Routes {
  /** One of the few timings, with its own numbers. */
  function ruleOf(fields: Fields, value: unknown): RequirementRule {
    const rule = new Fields(value && typeof value === 'object' ? { ...value } : {})
    const type = (value as RequirementRule | undefined)?.type
    try {
      switch (type) {
        case 'after_start':
          return { type, days: numberIn(rule, 'days', 0) }
        case 'after_return':
          return { type, days: numberIn(rule, 'days', 1) }
        case 'every':
          return { type, period: rule.oneOf('period', PERIODS, 'Choose how often.') }
        case 'after_last':
          return { type, days: numberIn(rule, 'days', 1), firstDays: numberIn(rule, 'firstDays', 0) }
        case 'yearly':
          return { type, month: numberIn(rule, 'month', 1, 12), day: numberIn(rule, 'day', 1, 31) }
        case 'once_on':
          return { type, dueOn: dayIn(rule) }
        case 'until_expiry': {
          const id = (value as { certificationTypeId?: string }).certificationTypeId ?? ''
          if (store.certificationTypes.some((item) => item.id === id)) {
            return { type, certificationTypeId: id }
          }
        }
      }
    } catch (error) {
      if (!(error instanceof RangeError)) throw error
      fields.reject('rule', error.message)
    }
    fields.reject('rule', 'Choose how often it is due.')

    return { type: 'every', period: 'year' }
  }

  function numberIn(rule: Fields, name: string, min: number, max = 3650): number {
    const before = rule.number(name, min, max)
    try {
      rule.check()
    } catch {
      throw new RangeError(`Enter a number between ${min} and ${max}.`)
    }

    return before
  }

  function dayIn(rule: Fields): string {
    const day = rule.optionalDay('dueOn')
    if (day === null || !isDay(day)) throw new RangeError('Enter a real date.')

    return day
  }

  function values(body: Record<string, unknown>) {
    const fields = new Fields(body)
    const known = (ids: string[], rows: { id: string }[]) =>
      ids.filter((id) => rows.some((row) => row.id === id))
    const appliesTo = fields.oneOf('appliesTo', TARGETS, 'Choose who it applies to.')
    const validatedBy = fields.optional('validatedBy')
    const validatedOn = fields.optionalDay('validatedOn')
    if (validatedBy && !validatedOn) fields.reject('validatedOn', 'Enter the day it was validated.')
    if (validatedOn && !validatedBy) fields.reject('validatedBy', 'Enter who validated it.')
    const read = {
      name: fields.text('name'),
      description: fields.text('description', 1000),
      area: fields.oneOf('area', AREAS, 'Choose an area.'),
      appliesTo,
      positionIds: appliesTo === 'staff' ? known(fields.list('positionIds'), store.positions) : [],
      facilityIds:
        appliesTo === 'staff' ? [] : known(fields.list('facilityIds'), store.facilities),
      rule: ruleOf(fields, body.rule),
      documentTypeIds: known(fields.list('documentTypeIds'), store.documentTypes),
      sourceClass: fields.oneOf('sourceClass', SOURCES, 'Choose where it comes from.'),
      citation: fields.optional('citation'),
      validatedBy,
      validatedOn,
    }
    if (read.rule.type === 'until_expiry' && appliesTo !== 'staff') {
      fields.reject('rule', 'Only staff members have certificates.')
    }
    if (read.rule.type === 'after_return' && appliesTo !== 'resident') {
      fields.reject('rule', 'Only residents have hospital stays.')
    }
    fields.check()

    return read
  }

  return {
    'GET /api/requirements': () =>
      [...store.requirements]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((row) => requirementView(store, row)),
    'POST /api/requirements': ({ body }) => {
      const row: RequirementRow = {
        id: newId(),
        ...values(body),
        active: true,
        startsOn: firstDayOf(monthOf(today())),
        countsFrom: today(),
      }
      store.requirements.push(row)

      return created(requirementView(store, row))
    },
    'GET /api/requirements/:id': ({ params }) =>
      requirementView(store, byId(store.requirements, params.id)),
    'PATCH /api/requirements/:id': ({ params, body }) => {
      const row = byId(store.requirements, params.id)
      if (typeof body.active === 'boolean') {
        row.active = body.active

        return requirementView(store, row)
      }
      const next = values(body)
      const timingChanges =
        JSON.stringify(next.rule) !== JSON.stringify(row.rule) || next.appliesTo !== row.appliesTo
      if (timingChanges) {
        // What was done stays as it was. The new timing starts today.
        const past = { ...row }
        store.pastEntries.push(
          ...entriesUntil(store, addMonths(today(), 24), today())
            .filter(({ requirement, doneOn }) => requirement.id === row.id && doneOn !== null)
            .map((entry) => ({ ...entry, requirement: past })),
        )
        row.startsOn = firstDayOf(monthOf(today()))
        row.countsFrom = today()
      }
      Object.assign(row, next)

      return requirementView(store, row)
    },
  }
}
