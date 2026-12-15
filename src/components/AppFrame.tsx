import type { ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router'
import type { Account } from '@/api/authentication'
import { Notice } from '@/components/Notice'
import { Button, buttonVariants } from '@/components/ui/button'
import { useSession } from '@/hooks/useSession'
import { ROLE_LABELS } from '@/lib/roles'

/**
 * Navigation state the frame understands. It belongs to one page visit, so it goes away
 * with the next one. It names the account, so it is never shown to someone else.
 */
export interface FrameNotice {
  passwordChangedBy: Account['id']
}

const linkClassName = buttonVariants({
  variant: 'ghost',
  className: 'aria-[current=page]:bg-secondary aria-[current=page]:underline underline-offset-8',
})

export function AppFrame({ children }: { children: ReactNode }) {
  const { account, isAdministrator, signOut } = useSession()
  const notice = useLocation().state as FrameNotice | null

  return (
    <div className="min-h-dvh">
      <header className="border-b bg-card">
        <div className="mx-auto max-w-5xl px-4 pt-4 pb-2 md:px-6">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-1">
            <p className="text-xl font-semibold">KindredCare</p>
            <p className="wrap-anywhere">
              {account.email}{' '}
              <span className="font-medium whitespace-nowrap">
                ({ROLE_LABELS[account.role]})
              </span>
            </p>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <nav aria-label="Main" className="flex flex-wrap items-center gap-2">
              <NavLink to="/locations" className={linkClassName}>
                Locations
              </NavLink>
              {isAdministrator && (
                <NavLink to="/users" className={linkClassName}>
                  Users
                </NavLink>
              )}
            </nav>
            <div className="flex flex-wrap items-center gap-2">
              <NavLink to="/change-password" className={linkClassName}>
                Change password
              </NavLink>
              <Button variant="ghost" onClick={signOut}>
                Sign out
              </Button>
            </div>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 md:px-6">
        {notice?.passwordChangedBy === account.id && (
          <Notice>Your password was changed.</Notice>
        )}
        {children}
      </main>
    </div>
  )
}
