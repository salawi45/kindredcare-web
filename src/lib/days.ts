/**
 * Calendar days, `YYYY-MM-DD` as the API gives them. A day has no time and no time zone, so
 * it is only ever computed on as text or in UTC: nothing moves it to the tablet's own day.
 */
export type Day = string

/** `YYYY-MM`. */
export type Month = string

const DAY_MS = 24 * 60 * 60 * 1000

function utc(day: Day): Date {
  return new Date(`${day}T00:00:00Z`)
}

function dayOf(date: Date): Day {
  return date.toISOString().slice(0, 10)
}

export function isDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = utc(value)

  return !Number.isNaN(date.getTime()) && dayOf(date) === value
}

export function isMonth(value: string): boolean {
  return isDay(`${value}-01`)
}

/** Today at a location, or on this device when no time zone is given. */
export function today(timeZone?: string): Day {
  return dayAt(new Date(), timeZone)
}

/** The day it is at a moment, in a time zone. */
export function dayAt(moment: Date, timeZone?: string): Day {
  // Swedish writes a date the way the API does.
  try {
    return moment.toLocaleDateString('sv-SE', { timeZone })
  } catch {
    // A zone this browser does not know.
    return moment.toLocaleDateString('sv-SE')
  }
}

export function addDays(day: Day, days: number): Day {
  return dayOf(new Date(utc(day).getTime() + days * DAY_MS))
}

/** The same day some months later, or the last day of that month if it is shorter. */
export function addMonths(day: Day, months: number): Day {
  const month = moveMonth(monthOf(day), months)
  const last = lastDayOf(month)
  const same = `${month}-${day.slice(8)}`

  return same > last ? last : same
}

/** How many days from one day to another. Negative when the second one is earlier. */
export function daysBetween(from: Day, to: Day): number {
  return Math.round((utc(to).getTime() - utc(from).getTime()) / DAY_MS)
}

export function monthOf(day: Day): Month {
  return day.slice(0, 7)
}

export function moveMonth(month: Month, months: number): Month {
  const [year, number] = month.split('-').map(Number)
  const index = year * 12 + (number - 1) + months

  return `${String(Math.floor(index / 12)).padStart(4, '0')}-${String((index % 12) + 1).padStart(2, '0')}`
}

export function firstDayOf(month: Month): Day {
  return `${month}-01`
}

export function lastDayOf(month: Month): Day {
  return addDays(firstDayOf(moveMonth(month, 1)), -1)
}

/** 0 is Sunday. */
export function weekdayNumber(day: Day): number {
  return utc(day).getUTCDay()
}

/** The Sunday a week starts on. */
export function weekStart(day: Day): Day {
  return addDays(day, -weekdayNumber(day))
}

export function weekFrom(start: Day): Day[] {
  return Array.from({ length: 7 }, (_, index) => addDays(start, index))
}

function format(day: Day, options: Intl.DateTimeFormatOptions): string {
  return utc(day).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' })
}

/** "Dec 21, 2026" */
export function shortDay(day: Day): string {
  return format(day, { dateStyle: 'medium' })
}

/** "December 21, 2026" */
export function longDate(day: Day): string {
  return format(day, { dateStyle: 'long' })
}

/** "Mon, Dec 21, 2026" */
export function weekdayAndDate(day: Day): string {
  return format(day, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
}

/** "Monday, December 21, 2026" */
export function longDay(day: Day): string {
  return format(day, { dateStyle: 'full' })
}

/** "Mon, Dec 21" */
export function weekdayAndDay(day: Day): string {
  return format(day, { weekday: 'short', month: 'short', day: 'numeric' })
}

/** "Mon 21", where the month is said already */
export function weekdayAndNumber(day: Day): string {
  return `${format(day, { weekday: 'short' })} ${format(day, { day: 'numeric' })}`
}

/** "December 2026" */
export function longMonth(month: Month): string {
  return format(firstDayOf(month), { month: 'long', year: 'numeric' })
}

/** "Dec 20 to 26, 2026", or "Dec 27, 2026 to Jan 2, 2027". */
export function dayRange(from: Day, to: Day): string {
  if (monthOf(from) === monthOf(to)) {
    return `${format(from, { month: 'short', day: 'numeric' })} to ${Number(to.slice(8))}, ${to.slice(0, 4)}`
  }
  if (from.slice(0, 4) === to.slice(0, 4)) {
    return `${format(from, { month: 'short', day: 'numeric' })} to ${shortDay(to)}`
  }

  return `${shortDay(from)} to ${shortDay(to)}`
}

/** "today", "tomorrow", "in 5 days", "3 days ago". */
export function fromToday(day: Day, now: Day): string {
  const days = daysBetween(now, day)
  if (days === 0) return 'today'
  if (days === 1) return 'tomorrow'
  if (days === -1) return 'yesterday'

  return days > 0 ? `in ${days} days` : `${-days} days ago`
}

/** A moment the API gave, as a day and a time on this device: "Dec 21, 2026, 3:05 PM". */
export function momentText(moment: string): string {
  return new Date(moment).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })
}

/** A moment as a date-and-time input takes it, on this device: "2026-12-21T15:05". */
export function momentForInput(moment: string | number = Date.now()): string {
  const date = new Date(moment)
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)

  return local.toISOString().slice(0, 16)
}

/** The other way round. What is not a moment stays as it was typed, and is refused. */
export function momentFromInput(value: string): string {
  const time = Date.parse(value)

  return Number.isNaN(time) ? value : new Date(time).toISOString()
}

/** "in 5 hours", "2 hours ago". Days once it is more than two of them. */
export function hoursFromNow(moment: string): string {
  const hours = (Date.parse(moment) - Date.now()) / 3_600_000
  const size = Math.abs(hours)
  const words =
    size < 1
      ? 'less than an hour'
      : size < 48
        ? `${Math.floor(size)} ${Math.floor(size) === 1 ? 'hour' : 'hours'}`
        : `${Math.floor(size / 24)} days`

  return hours >= 0 ? `in ${words}` : `${words} ago`
}

export function isPast(moment: string): boolean {
  return Date.parse(moment) < Date.now()
}
