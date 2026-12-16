// Adapted from Chip Filter by MiniDev (MIT). See THIRD_PARTY_NOTICES.md.
import { Radio as RadioPrimitive } from "@base-ui/react/radio"
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group"
import { cn } from "cn"

interface ChipOption<Value extends string> {
  value: Value
  label: string
}

interface ChipFilterProps<Value extends string>
  extends Omit<
    RadioGroupPrimitive.Props<Value>,
    "value" | "defaultValue" | "onValueChange" | "children"
  > {
  options: readonly ChipOption<Value>[]
  value: Value
  onValueChange: (value: Value) => void
}

/** A row of chips above a list, to show one part of it. One chip is always chosen. */
function ChipFilter<Value extends string>({
  options,
  value,
  onValueChange,
  className,
  ...props
}: ChipFilterProps<Value>) {
  return (
    <RadioGroupPrimitive
      data-slot="chip-filter"
      value={value}
      onValueChange={(chosen) => onValueChange(chosen)}
      className={cn("flex flex-wrap gap-2", className)}
      {...props}
    >
      {options.map((option) => (
        <RadioPrimitive.Root
          key={option.value}
          value={option.value}
          className="inline-flex min-h-touch min-w-touch cursor-default items-center justify-center rounded-lg border border-input bg-card px-5 py-2 font-semibold select-none not-data-checked:hover:bg-muted focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring data-checked:border-primary data-checked:bg-accent data-checked:text-accent-foreground"
        >
          {option.label}
        </RadioPrimitive.Root>
      ))}
    </RadioGroupPrimitive>
  )
}

export { ChipFilter }
