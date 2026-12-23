import {
  CalendarDaysIcon,
  ClipboardCheckIcon,
  EllipsisIcon,
  FolderOpenIcon,
  HouseIcon,
  IdCardIcon,
  KeyRoundIcon,
  MapPinIcon,
  UsersRoundIcon,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { NavLink, useLocation } from 'react-router'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { useSession } from '@/hooks/useSession'
import { shows, type PlannedFeature } from '@/lib/features'
import { cn } from '@/lib/utils'

interface MenuEntry {
  /** The entry is current on this address and on every address under it. */
  path: string
  label: string
  icon: LucideIcon
  administratorsOnly?: boolean
  feature?: PlannedFeature
}

/** The whole menu, in order. */
const ENTRIES: MenuEntry[] = [
  { path: '/home', label: 'Home', icon: HouseIcon, feature: 'home' },
  { path: '/residents', label: 'Residents', icon: UsersRoundIcon },
  { path: '/schedule', label: 'Schedule', icon: CalendarDaysIcon, feature: 'schedule' },
  { path: '/staff', label: 'Staff', icon: IdCardIcon },
  { path: '/compliance', label: 'Compliance', icon: ClipboardCheckIcon, feature: 'compliance' },
  { path: '/records', label: 'Records', icon: FolderOpenIcon, feature: 'records' },
  { path: '/locations', label: 'Locations', icon: MapPinIcon },
  { path: '/users', label: 'Users', icon: KeyRoundIcon, administratorsOnly: true },
]

/** There is room for five on the narrowest phone. With more, the fifth opens the others. */
const PHONE_ROOM = 5

const entryClassName =
  'group flex min-h-touch w-full flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-center text-[max(0.73rem,13px)] font-semibold focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-sidebar-ring aria-[current=page]:font-bold md:gap-1 md:py-1.5 md:text-[0.85rem]'

/** A column on the left, or a bar at the bottom on a phone. Either way it stays in view. */
export function MainMenu() {
  const { isAdministrator } = useSession()
  const entries = ENTRIES.filter(
    (entry) => (isAdministrator || !entry.administratorsOnly) && shows(entry.feature),
  )
  const hasMore = entries.length > PHONE_ROOM
  const more = hasMore ? entries.slice(PHONE_ROOM - 1) : []

  return (
    <nav
      aria-label="Main"
      className="border-sidebar-border bg-sidebar text-sidebar-foreground max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-10 max-md:border-t md:border-r print:hidden"
    >
      <ul className="grid max-md:auto-cols-fr max-md:grid-flow-col max-md:py-1 md:sticky md:top-(--top-bar) md:max-h-[calc(100dvh-var(--top-bar))] md:gap-1.5 md:overflow-y-auto md:px-1.5 md:py-4 md:short:gap-1 md:short:py-2">
        {entries.map((entry) => (
          <li key={entry.path} className={cn(more.includes(entry) && 'max-md:hidden')}>
            <NavLink to={entry.path} className={entryClassName}>
              <EntryIcon icon={entry.icon} />
              {entry.label}
            </NavLink>
          </li>
        ))}
        {hasMore && (
          <li className="md:hidden">
            <MoreMenu entries={more} />
          </li>
        )}
      </ul>
    </nav>
  )
}

function EntryIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="grid h-8 w-14 place-items-center rounded-lg group-hover:bg-sidebar-accent group-aria-[current=page]:bg-sidebar-primary group-aria-[current=page]:text-sidebar-primary-foreground md:h-10 md:short:h-8">
      <Icon aria-hidden className="size-6" />
    </span>
  )
}

/** The entries a phone has no room for. */
function MoreMenu({ entries }: { entries: MenuEntry[] }) {
  const location = useLocation()
  const [shownOn, setShownOn] = useState(location)
  const [open, setOpen] = useState(false)
  // A page that opens puts the focus on its heading. The button must not take it back.
  const [returnsFocus, setReturnsFocus] = useState(true)
  const current = entries.some(
    ({ path }) => location.pathname === path || location.pathname.startsWith(`${path}/`),
  )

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
      <PopoverTrigger className={entryClassName} aria-current={current ? 'page' : undefined}>
        <EntryIcon icon={EllipsisIcon} />
        More
      </PopoverTrigger>
      <PopoverContent align="end" side="top" aria-label="More" finalFocus={returnsFocus}>
        <ul>
          {entries.map(({ path, label, icon: Icon }) => (
            <li key={path}>
              <NavLink
                to={path}
                className="flex min-h-touch items-center gap-4 rounded-lg px-4 font-semibold hover:bg-muted focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-ring aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground"
              >
                <Icon aria-hidden className="size-6" />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
