import { ChevronDownIcon, CircleUserRoundIcon } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { buttonVariants } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTrigger,
} from '@/components/ui/popover'
import { useSession } from '@/hooks/useSession'
import { ROLE_LABELS } from '@/lib/roles'
import { cn } from '@/lib/utils'

/** Who is signed in, and what they can do with their own account. */
export function AccountPanel() {
  const { account } = useSession()
  const location = useLocation()
  const [shownOn, setShownOn] = useState(location)
  const [open, setOpen] = useState(false)
  // A page that opens puts the focus on its heading. The button must not take it back.
  const [returnsFocus, setReturnsFocus] = useState(true)
  const role = ROLE_LABELS[account.role]

  // Going anywhere closes the panel: by its link, the menu or the browser's Back.
  if (shownOn.key !== location.key) {
    setShownOn(location)
    setReturnsFocus(shownOn.pathname === location.pathname)
    setOpen(false)
  }

  function changeOpen(next: boolean) {
    setReturnsFocus(true)
    setOpen(next)
  }

  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger
        className={cn(
          buttonVariants({ variant: 'ghost' }),
          'min-w-touch shrink px-4 data-popup-open:bg-muted',
        )}
      >
        <CircleUserRoundIcon aria-hidden />
        {/* On a phone only the icon shows, but the button keeps its whole name. */}
        <span className="flex min-w-0 gap-x-1.5 max-md:sr-only">
          <span className="sr-only">Your account,</span>{' '}
          <span className="truncate">{account.email}</span>{' '}
          <span className="shrink-0">({role})</span>
        </span>
        <ChevronDownIcon aria-hidden className="max-md:hidden" />
      </PopoverTrigger>
      <PopoverContent align="end" aria-label="Your account" finalFocus={returnsFocus}>
        <PopoverDescription className="border-b px-4 pt-2 pb-3">
          <span className="block font-medium wrap-anywhere">{account.email}</span>{' '}
          <span className="block text-muted-foreground">{role}</span>
        </PopoverDescription>
        <Link
          to="/change-password"
          className={cn(buttonVariants({ variant: 'ghost' }), 'mt-2 w-full justify-start px-4')}
        >
          Change password
        </Link>
      </PopoverContent>
    </Popover>
  )
}
