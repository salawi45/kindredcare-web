import { cn } from '@/lib/utils'

interface CheckListProps {
  options: readonly { value: string; label: string }[]
  values: string[]
  onChange: (values: string[]) => void
  id?: string
  'aria-invalid'?: true
  'aria-labelledby'?: string
  'aria-describedby'?: string
}

/** Several choices out of a list, one per line, each line a full touch target. */
export function CheckList({
  options,
  values,
  onChange,
  'aria-invalid': invalid,
  ...group
}: CheckListProps) {
  return (
    <div
      {...group}
      role="group"
      className={cn(
        'max-h-96 divide-y overflow-y-auto rounded-lg border border-input bg-card',
        invalid && 'border-destructive ring-1 ring-destructive',
      )}
    >
      {options.map(({ value, label }, index) => (
        <label
          key={value}
          className="flex min-h-touch items-center gap-3 px-4 py-2 select-none hover:bg-muted has-checked:bg-accent has-checked:font-semibold has-checked:text-accent-foreground has-focus-visible:outline-3 has-focus-visible:-outline-offset-3 has-focus-visible:outline-ring"
        >
          <input
            type="checkbox"
            // The first one takes the focus when the group has an error.
            aria-invalid={index === 0 ? invalid : undefined}
            checked={values.includes(value)}
            onChange={(event) =>
              onChange(
                event.target.checked
                  ? [...values, value]
                  : values.filter((chosen) => chosen !== value),
              )
            }
            className="size-5 shrink-0 accent-primary outline-none"
          />
          <span className="min-w-0 wrap-anywhere">{label}</span>
        </label>
      ))}
    </div>
  )
}
