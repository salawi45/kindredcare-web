import type { ReactNode } from 'react'

/** A short fact about a record, in words: "Inactive", "You". */
export function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-lg border border-input bg-muted px-3 py-1 text-base font-medium">
      {children}
    </span>
  )
}
