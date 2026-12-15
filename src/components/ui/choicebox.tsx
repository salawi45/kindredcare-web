// Adapted from Choicebox by Halaska Studio (MIT). See THIRD_PARTY_NOTICES.md.
import { Radio as RadioPrimitive } from "@base-ui/react/radio"
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group"
import { useId } from "react"
import { cn } from "cn"

interface ChoiceboxOption<Value extends string> {
  value: Value
  title: string
  description: string
}

interface ChoiceboxProps<Value extends string>
  extends Omit<
    RadioGroupPrimitive.Props<Value>,
    "value" | "defaultValue" | "onValueChange" | "children"
  > {
  options: readonly ChoiceboxOption<Value>[]
  /** null while nothing is chosen. */
  value: Value | null
  onValueChange: (value: Value) => void
}

/** One choice out of a few, each on a card that explains it. */
function Choicebox<Value extends string>({
  options,
  value,
  onValueChange,
  className,
  ...props
}: ChoiceboxProps<Value>) {
  const id = useId()

  return (
    <RadioGroupPrimitive
      data-slot="choicebox"
      value={value}
      onValueChange={(chosen) => {
        if (chosen !== null) onValueChange(chosen)
      }}
      className={cn("group flex flex-col gap-3", className)}
      {...props}
    >
      {options.map((option) => (
        <RadioPrimitive.Root
          key={option.value}
          value={option.value}
          aria-labelledby={`${id}-${option.value}-title`}
          aria-describedby={`${id}-${option.value}-description`}
          className="flex min-h-touch cursor-default items-start gap-4 rounded-lg border border-input bg-card px-5 py-4 select-none group-aria-invalid:not-data-checked:border-destructive hover:bg-muted focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring data-checked:border-primary data-checked:bg-muted data-checked:ring-1 data-checked:ring-primary"
        >
          <span
            className={cn(
              "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border-2",
              option.value === value ? "border-primary bg-primary" : "border-input"
            )}
          >
            <RadioPrimitive.Indicator className="size-2.5 rounded-full bg-primary-foreground" />
          </span>
          <span className="min-w-0 flex-1">
            <span id={`${id}-${option.value}-title`} className="block font-medium">
              {option.title}
            </span>
            <span
              id={`${id}-${option.value}-description`}
              className="mt-1 block text-muted-foreground"
            >
              {option.description}
            </span>
          </span>
        </RadioPrimitive.Root>
      ))}
    </RadioGroupPrimitive>
  )
}

export { Choicebox }
