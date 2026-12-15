import * as React from "react"
import { cn } from "cn"

import { controlClassName } from "./control"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(controlClassName, "block field-sizing-content", className)}
      {...props}
    />
  )
}

export { Textarea }
