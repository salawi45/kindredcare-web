import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { PageHeading } from '@/components/PageHeading'
import { buttonVariants } from '@/components/ui/button'

interface PageTopProps {
  /** The browser tab's title: what kind of page, never a name. */
  title: string
  /** The visible heading, once it is known. */
  heading?: string
  /** A line under the heading. */
  detail?: ReactNode
  tags?: ReactNode
  /** Buttons on the right, or under the heading when there is no room. */
  children?: ReactNode
}

/** The heading of a page, what it is about and what can be done from it. */
export function PageTop({ title, heading, detail, tags, children }: PageTopProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 print:hidden">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <PageHeading title={title}>{heading}</PageHeading>
          {tags}
        </div>
        {detail && <p className="text-muted-foreground wrap-anywhere">{detail}</p>}
      </div>
      {children && <div className="flex flex-wrap items-start gap-3">{children}</div>}
    </div>
  )
}

interface ButtonLinkProps {
  to: string
  variant?: 'default' | 'outline' | 'ghost'
  /** What it acts on, for screen readers, when several links have the same words. */
  about?: string
  children: string
}

/** A link that looks like a button. */
export function ButtonLink({ to, variant = 'outline', about, children }: ButtonLinkProps) {
  return (
    <Link to={to} className={buttonVariants({ variant })}>
      {/* The space stays outside the hidden part, or it is lost from the name. */}
      {about ? `${children} ` : children}
      {about && <span className="sr-only">{about}</span>}
    </Link>
  )
}
