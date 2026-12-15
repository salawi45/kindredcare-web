import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { listUsers, type User } from '@/api/users'
import { FailureNotice } from '@/components/FailureNotice'
import { FormField } from '@/components/FormField'
import { Loading } from '@/components/Loading'
import { PageHeading } from '@/components/PageHeading'
import { RowLink } from '@/components/RowLink'
import { Button, buttonVariants } from '@/components/ui/button'
import { ChipFilter } from '@/components/ui/chip-filter'
import { Input } from '@/components/ui/input'
import { USER_MESSAGES } from '@/features/users/messages'
import { UserTags } from '@/features/users/UserTags'
import { useLoad } from '@/hooks/useLoad'
import { ROLE_LABELS } from '@/lib/roles'

const STATUSES = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
] as const

type Status = (typeof STATUSES)[number]['value']

export function UsersPage() {
  const { result, retry } = useLoad(listUsers())

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageHeading title="Users" />
        <Link to="/users/new" className={buttonVariants()}>
          Add user
        </Link>
      </div>
      {result === null && <Loading />}
      {result?.ok === false && (
        <FailureNotice failure={result.failure} onRetry={retry} messages={USER_MESSAGES} />
      )}
      {result?.ok && <UserList users={result.data} />}
    </>
  )
}

/** The filters stay in memory: a search can contain an email, so the address never has it. */
function UserList({ users }: { users: User[] }) {
  const searchRef = useRef<HTMLInputElement>(null)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<Status>('all')
  const wanted = search.trim().toLowerCase()
  const matches = users.filter(
    ({ email, active }) =>
      email.toLowerCase().includes(wanted) &&
      (status === 'all' || active === (status === 'active')),
  )

  function showAll() {
    setSearch('')
    setStatus('all')
    // The button goes away with the press, and must not take the focus with it.
    searchRef.current?.focus()
  }

  return (
    <>
      <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
        <div className="min-w-64 flex-1">
          <FormField label="Search by email">
            {(control) => (
              <Input
                {...control}
                ref={searchRef}
                type="search"
                inputMode="email"
                // Nothing typed here is remembered by the browser or sent to a spelling service.
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            )}
          </FormField>
        </div>
        <ChipFilter
          aria-label="Status"
          options={STATUSES}
          value={status}
          onValueChange={setStatus}
        />
      </div>
      <p role="status" className={matches.length > 0 ? 'text-muted-foreground' : undefined}>
        {countOf(matches.length)}
      </p>
      {matches.length === 0 ? (
        <Button variant="outline" onClick={showAll}>
          Show all users
        </Button>
      ) : (
        <ul className="space-y-3">
          {matches.map((user) => (
            <li key={user.id}>
              <RowLink
                to={`/users/${user.id}`}
                title={user.email}
                detail={ROLE_LABELS[user.role]}
                tags={<UserTags user={user} />}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function countOf(matches: number): string {
  if (matches === 0) return 'No users match.'

  return matches === 1 ? '1 user' : `${matches} users`
}
