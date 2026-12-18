import { PageHeading } from '@/components/PageHeading'
import { Tag } from '@/components/Tag'

interface PartHeadingProps {
  /** The browser tab's title: what kind of page, never a name. */
  title: string
  /** The visible heading, once it is known. */
  heading?: string
  /** What it belongs to, under the heading: "A room of House I". */
  belongsTo?: string
  retired?: boolean
}

/** The heading of a page about a room or a shift. Two houses can each have a Room 1. */
export function PartHeading({ title, heading, belongsTo, retired = false }: PartHeadingProps) {
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-4">
        <PageHeading title={title}>{heading}</PageHeading>
        {retired && <Tag>Retired</Tag>}
      </div>
      {belongsTo && <p className="text-muted-foreground wrap-anywhere">{belongsTo}</p>}
    </div>
  )
}
