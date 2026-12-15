import type { ReactNode } from 'react'

/** What is recorded about one thing, as labels and values. */
export function Details({ children }: { children: ReactNode }) {
  return <dl className="divide-y rounded-lg border bg-card px-5">{children}</dl>
}

export function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="gap-4 py-4 md:flex">
      <dt className="text-muted-foreground md:w-48 md:shrink-0">{label}</dt>
      <dd className="min-w-0 font-medium wrap-anywhere">{children}</dd>
    </div>
  )
}
