import * as React from "react"
import { cn } from "cn"
import { ChevronDownIcon } from "lucide-react"

import { controlClassName } from "./control"

function NativeSelect({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <div className="relative" data-slot="native-select-wrapper">
      <select
        data-slot="native-select"
        className={cn(controlClassName, "appearance-none pr-12", className)}
        {...props}
      />
      <ChevronDownIcon
        className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
    </div>
  )
}

export { NativeSelect }
