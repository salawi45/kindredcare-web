import { ChevronRightIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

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
      className="flex min-h-touch items-center gap-4 rounded-lg border border-input bg-card px-5 py-4 hover:bg-muted focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <span className="flex min-w-0 flex-1 flex-col items-start gap-x-4 gap-y-2 md:flex-row md:items-center md:justify-between">
        <span className="min-w-0">
          <span className="block text-lg font-semibold wrap-anywhere">{title}</span>{' '}
          <span className="block text-muted-foreground">{detail}</span>
        </span>{' '}
        {tags}
      </span>
      <ChevronRightIcon aria-hidden className="size-6 shrink-0 text-muted-foreground" />
    </Link>
  )
}
