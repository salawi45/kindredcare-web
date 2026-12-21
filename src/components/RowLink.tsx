import { ChevronRightIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cardClassName } from '@/components/ui/card'
import { cn } from '@/lib/utils'

/** A list as one card with a line between its rows. Each child is an `li` with a RowLink. */
export function RowList({ children }: { children: ReactNode }) {
  return (
    <ul
      className={cn(
        cardClassName,
        'divide-y [&>:first-child>a]:rounded-t-lg [&>:last-child>a]:rounded-b-lg',
      )}
    >
      {children}
    </ul>
  )
}

interface RowLinkProps {
  to: string
  title: string
  /** The line under the title. */
  detail: ReactNode
  tags?: ReactNode
}

/** One row of a list. The whole row opens the record. */
export function RowLink({ to, title, detail, tags }: RowLinkProps) {
  return (
    <Link
      to={to}
      // The outline is drawn inside the row, so the next row can't cover it.
      className="flex min-h-touch items-center gap-4 px-5 py-3 hover:bg-muted focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-ring"
    >
      <span className="flex min-w-0 flex-1 flex-col items-start gap-x-4 gap-y-2 md:flex-row md:items-center md:justify-between">
        <span className="min-w-0">
          <span className="block font-semibold wrap-anywhere">{title}</span>{' '}
          <span className="block text-muted-foreground">{detail}</span>
        </span>{' '}
        {tags && <span className="flex shrink-0 flex-wrap gap-2">{tags}</span>}
      </span>
      <ChevronRightIcon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
    </Link>
  )
}
