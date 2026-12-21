import { isDay, type Day } from '@/lib/days'
import { invalid } from '@/sample/server'

const BLANK = 'This value should not be blank.'

/**
 * Reads a request body field by field and collects what is wrong with it. `check` refuses
 * the request with every problem at once, as the API does.
 */
export class Fields {
  private readonly values: Record<string, unknown>
  private readonly problems: [string, string][] = []

  constructor(values: Record<string, unknown>) {
    this.values = values
  }

  /** Whether the field was sent. Missing and null both mean "leave as it is". */
  has(name: string): boolean {
    return this.values[name] !== undefined && this.values[name] !== null
  }

  reject(name: string, message: string): void {
    if (!this.problems.some(([field]) => field === name)) this.problems.push([name, message])
  }

  check(): void {
    if (this.problems.length > 0) throw invalid(...this.problems)
  }

  /** Text that must be there. */
  text(name: string, max = 200): string {
    const value = this.optional(name, max)
    if (value === null) this.reject(name, BLANK)

    return value ?? ''
  }

  /** Text, or null when it is blank. */
  optional(name: string, max = 200): string | null {
    const value = this.values[name]
    if (typeof value !== 'string' || value.trim() === '') return null
    if (value.length > max) {
      this.reject(name, `This value is too long. It should have ${max} characters or less.`)
    }

    return value.trim()
  }

  day(name: string): Day {
    const value = this.optionalDay(name)
    if (value === null) this.reject(name, 'Enter a real date as YYYY-MM-DD.')

    return value ?? ''
  }

  optionalDay(name: string): Day | null {
    const value = this.values[name]
    if (typeof value !== 'string' || value.trim() === '') return null
    if (!isDay(value)) {
      this.reject(name, 'Enter a real date as YYYY-MM-DD.')
      return null
    }

    return value
  }

  oneOf<const Value extends string>(name: string, values: readonly Value[], message: string): Value {
    const value = values.find((candidate) => candidate === this.values[name])
    if (value === undefined) this.reject(name, message)

    return value ?? values[0]
  }

  number(name: string, min: number, max: number): number {
    const value = this.values[name]
    if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
      this.reject(name, `This value should be between ${min} and ${max}.`)
      return min
    }

    return value
  }

  flag(name: string): boolean {
    return this.values[name] === true
  }

  list(name: string): string[] {
    const value = this.values[name]

    return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : []
  }
}
