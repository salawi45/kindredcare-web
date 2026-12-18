import { useId, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { Result } from '@/api/client'
import { FailureNotice } from '@/components/FailureNotice'
import { Loading } from '@/components/Loading'
import { Tag } from '@/components/Tag'
import { buttonVariants } from '@/components/ui/button'
import { cardClassName } from '@/components/ui/card'
import { useSession } from '@/hooks/useSession'

interface Item {
  id: string
  active: boolean
}

interface ListCardProps<T extends Item> {
  title: string
  load: { result: Result<T[]> | null; retry: () => void }
  /** Shown when the API has none at all. */
  empty: string
  /** The add page, and the words on its link. Offered to administrators only. */
  add: { to: string; label: string }
  /** Above the list, when it has anything in it. */
  summary?: (items: T[]) => ReactNode
  row: (item: T) => {
    title: string
    detail: ReactNode
    /** The edit page. Offered to administrators only. */
    editTo: string
  }
}

/**
 * A list of one location, as a card: the active ones in the API's order, then the retired
 * ones under their own heading. Agents see the same list and nothing that changes it (D-061).
 */
export function ListCard<T extends Item>({
  title,
  load,
  empty,
  add,
  summary,
  row,
}: ListCardProps<T>) {
  const { isAdministrator } = useSession()
  const headingId = useId()
  const retiredId = useId()
  const { result, retry } = load
  const items = result?.ok ? result.data : []
  const active = items.filter((item) => item.active)
  const retired = items.filter((item) => !item.active)

  function rows(list: T[], labelledBy: string) {
    return (
      <ul aria-labelledby={labelledBy} className="divide-y border-t">
        {list.map((item) => {
          const { title, detail, editTo } = row(item)
          return (
            <li key={item.id} className="flex min-h-touch items-center gap-4 px-5 py-3">
              <div className="flex min-w-0 flex-1 flex-col items-start gap-x-4 gap-y-2 md:flex-row md:items-center md:justify-between">
                <div className="min-w-0">
                  <p className="font-semibold wrap-anywhere">{title}</p>
                  <p className="text-muted-foreground">{detail}</p>
                </div>
                {!item.active && <Tag>Retired</Tag>}
              </div>
              {isAdministrator && (
                <Link to={editTo} className={buttonVariants({ variant: 'outline' })}>
                  {/* The space stays outside the hidden part, or it is lost from the name. */}
                  {'Edit '}
                  <span className="sr-only">{title}</span>
                </Link>
              )}
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <section aria-labelledby={headingId} className={cardClassName}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-5 py-3">
        <h2 id={headingId} className="text-xl font-semibold">
          {title}
        </h2>
        {isAdministrator && (
          <Link to={add.to} className={buttonVariants({ variant: 'outline' })}>
            {add.label}
          </Link>
        )}
      </div>
      {result === null && (
        <div className="border-t px-5 py-4">
          <Loading />
        </div>
      )}
      {result?.ok === false && (
        <div className="border-t px-5 py-4">
          <FailureNotice failure={result.failure} onRetry={retry} />
        </div>
      )}
      {result?.ok && items.length === 0 && <p className="border-t px-5 py-4">{empty}</p>}
      {items.length > 0 && summary && (
        <div className="space-y-3 border-t px-5 py-4">{summary(items)}</div>
      )}
      {active.length > 0 && rows(active, headingId)}
      {retired.length > 0 && (
        <>
          <h3 id={retiredId} className="border-t px-5 pt-4 pb-2 font-semibold text-muted-foreground">
            Retired
          </h3>
          {rows(retired, retiredId)}
        </>
      )}
    </section>
  )
}
