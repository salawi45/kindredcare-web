import type { ReactNode } from 'react'

/** A short fact about a record, in words: "Inactive", "You". */
export function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-lg bg-muted px-2.5 py-0.5 text-[0.9rem] font-semibold text-muted-foreground">
      {children}
    </span>
  )
}
