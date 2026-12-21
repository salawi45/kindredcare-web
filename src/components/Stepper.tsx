import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { addDays, isDay, type Day } from '@/lib/days'
import { cn } from '@/lib/utils'

interface StepperProps {
  /** What one step is: "day", "week", "month". */
  unit: string
  onPrevious: () => void
  onNext: () => void
  className?: string
  /** What is on the screen now, between the two arrows. */
  children: ReactNode
}

/** Goes back and forward in time. */
export function Stepper({ unit, onPrevious, onNext, className, children }: StepperProps) {
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <Button variant="outline" size="icon" aria-label={`Previous ${unit}`} onClick={onPrevious}>
        <ChevronLeftIcon aria-hidden />
      </Button>
      {children}
      <Button variant="outline" size="icon" aria-label={`Next ${unit}`} onClick={onNext}>
        <ChevronRightIcon aria-hidden />
      </Button>
    </div>
  )
}

interface DayStepperProps {
  day: Day
  today: Day
  onChange: (day: Day) => void
}

/** One day: the one before, the one after, any other, and back to today. */
export function DayStepper({ day, today, onChange }: DayStepperProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Stepper
        unit="day"
        onPrevious={() => onChange(addDays(day, -1))}
        onNext={() => onChange(addDays(day, 1))}
      >
        <Input
          type="date"
          aria-label="Day"
          value={day}
          onChange={({ target }) => {
            // Emptied or half typed: the page keeps the day it has.
            if (isDay(target.value)) onChange(target.value)
          }}
          className="w-44"
        />
      </Stepper>
      {day !== today && (
        <Button variant="ghost" onClick={() => onChange(today)}>
          Today
        </Button>
      )}
    </div>
  )
}
