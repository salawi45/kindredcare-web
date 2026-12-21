import { ChevronRightIcon } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { Failure } from '@/api/client'
import { FailureNotice } from '@/components/FailureNotice'
import { Loading } from '@/components/Loading'
import { cardClassName } from '@/components/ui/card'
import type { Load } from '@/hooks/useLoad'
import { cn } from '@/lib/utils'

interface CardSectionProps {
  title: string
  /** What can be done with the whole card, on the right of its title. */
  action?: ReactNode
  className?: string
  children: ReactNode
}

/** A card with a heading. Its parts are CardRows, CardText and Loaded. */
export function CardSection({ title, action, className, children }: CardSectionProps) {
  const id = useId()

  return (
    <section aria-labelledby={id} className={cn(cardClassName, 'overflow-clip', className)}>
      <div className="flex min-h-touch flex-wrap items-center justify-between gap-x-4 gap-y-3 px-5 py-3">
        <h2 id={id} className="text-xl font-semibold wrap-anywhere">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}

/** Words in a card, under its heading or between its rows. */
export function CardText({ children }: { children: ReactNode }) {
  return <div className="space-y-3 border-t px-5 py-4">{children}</div>
}

/** A smaller heading that groups the rows under it. */
export function CardGroup({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()

  return (
    <>
      <h3 id={id} className="border-t px-5 pt-4 pb-2 font-semibold text-muted-foreground">
        {title}
      </h3>
      <CardRows labelledBy={id}>{children}</CardRows>
    </>
  )
}

export function CardRows({ labelledBy, children }: { labelledBy?: string; children: ReactNode }) {
  return (
    <ul aria-labelledby={labelledBy} className="divide-y border-t">
      {children}
    </ul>
  )
}

interface CardRowProps {
  title: ReactNode
  /** The line under the title. */
  detail?: ReactNode
  tags?: ReactNode
  /** Opens the record. The whole row is the link, so it can't have an action as well. */
  to?: string
  /** A button or a link at the end of the row. */
  action?: ReactNode
}

export function CardRow({ title, detail, tags, to, action }: CardRowProps) {
  const text = (
    <span className="flex min-w-0 flex-[1_1_9rem] flex-col items-start gap-x-4 gap-y-2 md:flex-row md:items-center md:justify-between">
      <span className="min-w-0">
        <span className="block font-semibold wrap-anywhere">{title}</span>{' '}
        {detail && <span className="block text-muted-foreground wrap-anywhere">{detail}</span>}
      </span>{' '}
      {tags && <span className="flex shrink-0 flex-wrap gap-2">{tags}</span>}
    </span>
  )

  return (
    <li>
      {to ? (
        <Link
          to={to}
          className="flex min-h-touch items-center gap-4 px-5 py-3 hover:bg-muted focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-ring"
        >
          {text}
          <ChevronRightIcon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
        </Link>
      ) : (
        <div className="flex min-h-touch flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
          {text}
          {action}
        </div>
      )}
    </li>
  )
}

interface LoadedProps<Answer> {
  load: Load<Answer>
  /** Failure wording where the general one does not fit. */
  messages?: Partial<Record<Failure['kind'], string>>
  /** Inside a card, with the space its rows have. */
  inCard?: boolean
  children: (answer: Answer) => ReactNode
}

/** Loading, then what was loaded or what went wrong. */
export function Loaded<Answer>({ load, messages, inCard = false, children }: LoadedProps<Answer>) {
  const { result, retry } = load
  if (result?.ok) return children(result.data)

  const waiting =
    result === null ? (
      <Loading />
    ) : (
      <FailureNotice failure={result.failure} onRetry={retry} messages={messages} />
    )

  return inCard ? <CardText>{waiting}</CardText> : waiting
}
