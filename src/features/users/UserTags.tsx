import { Fragment } from 'react'
import type { User } from '@/api/users'
import { Tag } from '@/components/Tag'
import { useSession } from '@/hooks/useSession'

/** What is worth noticing about a user. Most have nothing. */
export function UserTags({ user }: { user: User }) {
  const { account } = useSession()
  const tags = [
    user.id === account.id && 'You',
    !user.active && 'Inactive',
    user.mustChangePassword && 'Temporary password',
  ].filter((tag) => tag !== false)
  if (tags.length === 0) return null

  return (
    <span className="flex flex-wrap gap-2">
      {tags.map((tag) => (
        <Fragment key={tag}>
          {/* The space keeps the words apart for screen readers. */}
          <Tag>{tag}</Tag>{' '}
        </Fragment>
      ))}
    </span>
  )
}
