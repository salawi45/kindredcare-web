import type { Shift } from '@/api/shifts'

/**
 * A time of the house, `HH:MM` as the API gives it, in the US 12-hour style: "7:00 AM",
 * "12:30 PM". Read from the text alone, never through a date, so nothing converts it to the
 * tablet's time zone. Anything else is shown as it came.
 */
export function clockTime(time: string): string {
  const match = /^(\d{2}):(\d{2})$/.exec(time)
  if (match === null) return time
  const hour = Number(match[1])
  if (hour > 23) return time

  return `${hour % 12 === 0 ? 12 : hour % 12}:${match[2]} ${hour < 12 ? 'AM' : 'PM'}`
}

/** "7:00 AM to 7:00 PM", or "7:00 PM to 7:00 AM the next day". */
export function hoursOf({ startsAt, endsAt, endsNextDay }: Shift): string {
  const hours = `${clockTime(startsAt)} to ${clockTime(endsAt)}`

  return endsNextDay ? `${hours} the next day` : hours
}

export function peopleNeededOf({ peopleNeeded }: Shift): string {
  return peopleNeeded === 1 ? '1 person needed' : `${peopleNeeded} people needed`
}
