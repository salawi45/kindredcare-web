import { useRef, type MouseEvent, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import type { Account } from '@/api/authentication'
import { AccountPanel } from '@/components/AccountPanel'
import { MainMenu } from '@/components/MainMenu'
import { Notice } from '@/components/Notice'
import { PrintedSampleTag, SampleTag } from '@/components/SampleTag'
import { Button, buttonVariants } from '@/components/ui/button'
import { useSession } from '@/hooks/useSession'
import { cn } from '@/lib/utils'

/**
 * Navigation state the frame understands. It belongs to one page visit, so it goes away
 * with the next one. It names the account, so it is never shown to someone else.
 */
export interface FrameNotice {
  passwordChangedBy: Account['id']
}

/**
 * The top bar, the menu and the page. The bar stays in view, so signing out always does
 * (D-054). It is outside the grid, or it would only stick within its own row. On a phone, the
 * space under the page is the bottom bar's. index.css has the top bar's height, and keeps
 * whatever has the focus clear of both.
 */
export function AppFrame({ children }: { children: ReactNode }) {
  const { account, signOut } = useSession()
  const notice = useLocation().state as FrameNotice | null
  const mainRef = useRef<HTMLElement>(null)

  function skipToContent(event: MouseEvent) {
    // Following the link would change the address, and that would drop the notice.
    event.preventDefault()
    mainRef.current?.focus()
  }

  return (
    <div className="max-md:pb-20 print:pb-0">
      <a
        href="#content"
        onClick={skipToContent}
        className={cn(
          buttonVariants({ variant: 'outline' }),
          'fixed top-2 left-2 z-30 not-focus:-translate-y-[200%] print:hidden',
        )}
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-20 flex h-(--top-bar) items-center gap-1.5 border-b bg-card pr-1.5 pl-4 md:gap-2 md:pr-4 md:pl-6 print:hidden">
        <div className="mr-auto flex flex-col items-start gap-x-3 md:flex-row md:items-center">
          <p className="text-lg/6 font-bold">KindredCare</p>
          <SampleTag />
        </div>
        <AccountPanel />
        {/* Never inside the panel: on a shared tablet, leaving is the easiest thing to do. */}
        <Button variant="ghost" onClick={signOut}>
          Sign out
        </Button>
      </header>
      <div className="md:grid md:min-h-[calc(100dvh-var(--top-bar))] md:grid-cols-[6.5rem_minmax(0,1fr)] print:block">
        <MainMenu />
        <main
          id="content"
          ref={mainRef}
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl space-y-5 px-4 py-6 outline-none md:px-8"
        >
          <PrintedSampleTag />
          {notice?.passwordChangedBy === account.id && (
            <Notice>Your password was changed.</Notice>
          )}
          {children}
        </main>
      </div>
    </div>
  )
}
