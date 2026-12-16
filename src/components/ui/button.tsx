import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

// One height only: every button is at least a full touch target (D-026).
const buttonVariants = cva(
  "inline-flex min-h-touch shrink-0 items-center justify-center gap-2 rounded-lg border px-5 py-2 text-center text-base font-semibold transition-colors select-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring data-disabled:cursor-default [&_svg]:pointer-events-none [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary text-primary-foreground hover:bg-[color-mix(in_oklch,var(--primary),black_15%)]",
        outline: "border-input bg-card text-foreground hover:bg-muted",
        ghost: "border-transparent text-foreground hover:bg-muted",
        destructive:
          "border-transparent bg-destructive text-white hover:bg-[color-mix(in_oklch,var(--destructive),black_15%)]",
      },
      size: {
        default: "",
        icon: "size-touch p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

type ButtonProps = ButtonPrimitive.Props &
  VariantProps<typeof buttonVariants> & {
    /**
     * Text shown while the button is working, or false when it is not. A working button
     * keeps the keyboard focus but cannot be pressed.
     */
    working?: string | false
  }

function Button({
  className,
  variant = "default",
  size = "default",
  working = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      disabled={disabled || working !== false}
      focusableWhenDisabled
      {...props}
    >
      {working === false ? children : working}
    </ButtonPrimitive>
  )
}

export { Button, buttonVariants }
