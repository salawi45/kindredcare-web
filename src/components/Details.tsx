import type { ReactNode } from 'react'
import { cardClassName } from '@/components/ui/card'
import { cn } from '@/lib/utils'

/** What is recorded about one thing, as labels and values. */
export function Details({ children }: { children: ReactNode }) {
  return <dl className={cn(cardClassName, 'divide-y px-5')}>{children}</dl>
}

export function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="gap-4 py-3 md:flex">
      <dt className="text-muted-foreground md:w-48 md:shrink-0">{label}</dt>
      <dd className="min-w-0 font-medium wrap-anywhere">{children}</dd>
    </div>
  )
}
