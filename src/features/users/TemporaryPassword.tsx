import { PageHeading } from '@/components/PageHeading'
import { Button } from '@/components/ui/button'
import { cardClassName } from '@/components/ui/card'
import type { IssuedPassword } from '@/features/users/useIssuedPassword'
import { cn } from '@/lib/utils'

interface TemporaryPasswordProps {
  issued: IssuedPassword
  onDone: () => void
}

/** Shows a temporary password once, after the API has accepted it. */
export function TemporaryPassword({ issued, onDone }: TemporaryPasswordProps) {
  const { user, password } = issued

  return (
    <>
      <PageHeading title="Temporary password" />
      {password === null ? (
        <p>The password is no longer shown. Reset the password of this user to get a new one.</p>
      ) : (
        <>
          <div className={cn(cardClassName, 'space-y-3 px-5 py-6')}>
            <p className="font-medium wrap-anywhere">{user.email}</p>
            {/* Not to be translated: that would change it, and send it to a service. */}
            <p translate="no" className="font-mono text-2xl font-semibold select-all md:text-3xl">
              {password}
            </p>
          </div>
          <p className="max-w-xl">
            Give this password to the person directly. It is shown only once. They will choose
            their own when they sign in.
          </p>
        </>
      )}
      <Button onClick={onDone}>Done</Button>
    </>
  )
}
