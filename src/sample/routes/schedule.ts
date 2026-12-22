import type { AttendanceReport, Schedule, ScheduleCopy } from '@/api/planned'
import { addDays, daysBetween, firstDayOf, isDay, isMonth, lastDayOf, type Day } from '@/lib/days'
import { Fields } from '@/sample/fields'
import { newId } from '@/sample/ids'
import { administratorsOnly, created, invalid, type Routes } from '@/sample/server'
import {
  hasStarted,
  overlapping,
  refusal,
  residentsInCare,
  residentsOn,
  rowsOf,
  shiftPlan,
  shiftsBetween,
} from '@/sample/schedule'
import type { ShiftAssignmentRow, Store } from '@/sample/store'
import { byId, named, staffName, today } from '@/sample/views'

export function scheduleRoutes(store: Store): Routes {
  function dayIn(value: unknown, field: string): Day {
    if (typeof value !== 'string' || !isDay(value)) {
      throw invalid([field, 'Enter a real date as YYYY-MM-DD.'])
    }

    return value
  }

  function shiftOf(facilityId: string, shiftId: string) {
    return byId(
      store.shifts.filter((shift) => shift.facilityId === facilityId),
      shiftId,
    )
  }

  /** Gives residents to one person of a shift, and takes them from the others. */
  function giveResidents(rows: ShiftAssignmentRow[], residentId: string, assignmentId: string | null) {
    for (const row of rows) {
      row.residentIds = row.residentIds.filter((id) => id !== residentId)
      if (row.id === assignmentId) row.residentIds.push(residentId)
    }
  }

  return {
    'GET /api/facilities/:id/schedule': ({ params, query }): Schedule => {
      const from = dayIn(query.get('from'), 'from')
      const to = dayIn(query.get('to'), 'to')

      return {
        facility: named(store.facilities, params.id),
        from,
        to,
        shifts: shiftsBetween(store, params.id, from, to),
      }
    },
    'GET /api/facilities/:id/schedule/:day/:shiftId': ({ params }) =>
      shiftPlan(store, shiftOf(params.id, params.shiftId), dayIn(params.day, 'day')),

    'POST /api/shift-assignments': ({ body }) => {
      const fields = new Fields(body)
      const worksOn = fields.day('worksOn')
      const person = store.staff.find(({ id }) => id === body.staffMemberId)
      if (!person) fields.reject('staffMemberId', 'Choose a staff member.')
      const shift = byId(store.shifts, String(body.facilityShiftId))
      if (!shift.active) fields.reject('staffMemberId', 'This shift is retired.')
      fields.check()
      const reason = refusal(store, person!, shift, worksOn)
      if (reason) throw invalid(['staffMemberId', reason])

      const replaced = rowsOf(store, shift.id, worksOn).find(({ id }) => id === body.replacesId)
      if (body.replacesId && replaced?.worked !== false) {
        throw invalid(['replacesId', 'Choose someone who did not work.'])
      }
      const started = hasStarted(shift, worksOn)
      const row: ShiftAssignmentRow = {
        id: newId(),
        staffMemberId: person!.id,
        shiftId: shift.id,
        worksOn,
        // Someone added once the shift has started was not planned: they came.
        planned: !started,
        worked: started ? true : null,
        replacesId: replaced?.id ?? null,
        residentIds: [],
        voided: false,
      }
      store.shiftAssignments.push(row)
      // Whoever comes instead of someone looks after their residents.
      if (replaced) {
        row.residentIds = replaced.residentIds
        replaced.residentIds = []
      }

      return created(shiftPlan(store, shift, worksOn))
    },
    'PATCH /api/shift-assignments/:id': ({ params, body }) => {
      const row = byId(
        store.shiftAssignments.filter(({ voided }) => !voided),
        params.id,
      )
      const shift = byId(store.shifts, row.shiftId)
      if (body.voided === true) row.voided = true
      if (typeof body.worked === 'boolean') {
        if (!hasStarted(shift, row.worksOn)) {
          throw invalid(['worked', 'This shift has not started yet.'])
        }
        if (body.worked && row.worked === false) {
          // They count as busy again, so another shift can stand in the way.
          const other = overlapping(store, row.staffMemberId, shift, row.worksOn)
          if (other) throw invalid(['worked', 'They are on another shift at these hours.'])
        }
        row.worked = body.worked
      }

      return shiftPlan(store, shift, row.worksOn)
    },
    'PATCH /api/facilities/:id/schedule/:day/:shiftId/residents': ({ params, body }) => {
      const shift = shiftOf(params.id, params.shiftId)
      const day = dayIn(params.day, 'day')
      const rows = rowsOf(store, shift.id, day)
      // Someone at the hospital that day needs no caregiver.
      const inCare = residentsInCare(store, shift.facilityId, day)
      const changes = Array.isArray(body.residents) ? body.residents : []
      for (const { residentId, shiftAssignmentId } of changes) {
        const known = inCare.some((stay) => stay.residentId === residentId)
        if (!known || (shiftAssignmentId && !rows.some(({ id }) => id === shiftAssignmentId))) {
          throw invalid(['residents', 'Choose a resident and a caregiver of this shift.'])
        }
        giveResidents(rows, residentId, shiftAssignmentId)
      }

      return shiftPlan(store, shift, day)
    },

    'POST /api/facilities/:id/schedule/copy': ({ params, body }): ScheduleCopy => {
      const from = dayIn(body.from, 'from')
      const to = dayIn(body.to, 'to')
      const shifts = store.shifts.filter((shift) => shift.facilityId === params.id)
      const copy: ScheduleCopy = { copied: 0, leftOut: [] }
      const week = store.shiftAssignments.filter(
        (row) =>
          !row.voided &&
          row.planned &&
          row.worksOn >= from &&
          row.worksOn <= addDays(from, 6) &&
          shifts.some(({ id }) => id === row.shiftId),
      )
      for (const row of week) {
        const day = addDays(to, daysBetween(from, row.worksOn))
        const shift = byId(shifts, row.shiftId)
        const person = byId(store.staff, row.staffMemberId)
        // Already there: nothing to copy, and nothing went wrong.
        if (rowsOf(store, shift.id, day).some((other) => other.staffMemberId === person.id)) continue
        if (!shift.active || refusal(store, person, shift, day)) {
          copy.leftOut.push({
            staffMember: staffName(store, person.id),
            shift: { id: shift.id, name: shift.name },
            day,
            reason: !shift.active
              ? 'retired_shift'
              : overlapping(store, person.id, shift, day)
                ? 'other_shift'
                : 'inactive',
          })
          continue
        }
        const taken = rowsOf(store, shift.id, day).flatMap(({ residentIds }) => residentIds)
        const living = residentsOn(store, params.id, day).map(({ residentId }) => residentId)
        store.shiftAssignments.push({
          id: newId(),
          staffMemberId: person.id,
          shiftId: shift.id,
          worksOn: day,
          planned: true,
          worked: null,
          replacesId: null,
          residentIds: row.residentIds.filter((id) => living.includes(id) && !taken.includes(id)),
          voided: false,
        })
        copy.copied += 1
      }

      return copy
    },

    'GET /api/facilities/:id/attendance': administratorsOnly(({ params, query }): AttendanceReport => {
      const month = query.get('month') ?? ''
      if (!isMonth(month)) throw invalid(['month', 'Enter a month as YYYY-MM.'])
      const last = lastDayOf(month) < today() ? lastDayOf(month) : today()

      return {
        facility: named(store.facilities, params.id),
        month,
        shifts: shiftsBetween(store, params.id, firstDayOf(month), last).filter(
          ({ started, people }) => started && people.length > 0,
        ),
      }
    }),
  }
}
