import type { ApiRequest } from '@/api/client'
import type {
  AttendanceReport,
  NewShiftAssignment,
  Schedule,
  ScheduleCopy,
  ShiftPlan,
} from '@/api/planned'

function housePath(facilityId: string): `/api/${string}` {
  return `/api/facilities/${encodeURIComponent(facilityId)}`
}

function shiftPath(facilityId: string, day: string, shiftId: string): `/api/${string}` {
  return `${housePath(facilityId)}/schedule/${encodeURIComponent(day)}/${encodeURIComponent(shiftId)}`
}

/** Who is on each shift of a house, from one day to another. It names no resident. */
export function getSchedule(facilityId: string, from: string, to: string): ApiRequest<Schedule> {
  return {
    method: 'GET',
    path: `${housePath(facilityId)}/schedule?${new URLSearchParams({ from, to })}`,
  }
}

/** One shift on one day, with the residents each caregiver looks after. */
export function getShiftPlan(
  facilityId: string,
  day: string,
  shiftId: string,
): ApiRequest<ShiftPlan> {
  return { method: 'GET', path: shiftPath(facilityId, day, shiftId) }
}

/** Puts someone on a shift. Refused when they are on another one at the same hours. */
export function createShiftAssignment(assignment: NewShiftAssignment): ApiRequest<ShiftPlan> {
  return { method: 'POST', path: '/api/shift-assignments', body: assignment }
}

/** Marks whether someone worked, or takes them off the shift. */
export function updateShiftAssignment(
  id: string,
  change: { worked: boolean } | { voided: true },
): ApiRequest<ShiftPlan> {
  return {
    method: 'PATCH',
    path: `/api/shift-assignments/${encodeURIComponent(id)}`,
    body: change,
  }
}

/** Says who looks after these residents. The other residents of the shift stay as they are. */
export function assignShiftResidents(
  facilityId: string,
  day: string,
  shiftId: string,
  residents: { residentId: string; shiftAssignmentId: string | null }[],
): ApiRequest<ShiftPlan> {
  return {
    method: 'PATCH',
    path: `${shiftPath(facilityId, day, shiftId)}/residents`,
    body: { residents },
  }
}

/** Puts the people of one week on the same shifts of another, residents included. */
export function copySchedule(
  facilityId: string,
  from: string,
  to: string,
): ApiRequest<ScheduleCopy> {
  return { method: 'POST', path: `${housePath(facilityId)}/schedule/copy`, body: { from, to } }
}

export function getAttendance(facilityId: string, month: string): ApiRequest<AttendanceReport> {
  return {
    method: 'GET',
    path: `${housePath(facilityId)}/attendance?${new URLSearchParams({ month })}`,
  }
}
