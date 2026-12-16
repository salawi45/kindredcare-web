import { KeyRoundIcon, MapPinIcon, type LucideIcon } from 'lucide-react'
import { NavLink } from 'react-router'
import { useSession } from '@/hooks/useSession'

interface MenuEntry {
  /** The entry is current on this address and on every address under it. */
  path: string
  label: string
  icon: LucideIcon
  administratorsOnly?: boolean
}

/** The whole menu, in order. There is room for five entries on the narrowest phone. */
const ENTRIES: MenuEntry[] = [
  { path: '/locations', label: 'Locations', icon: MapPinIcon },
  { path: '/users', label: 'Users', icon: KeyRoundIcon, administratorsOnly: true },
]

/** A column on the left, or a bar at the bottom on a phone. Either way it stays in view. */
export function MainMenu() {
  const { isAdministrator } = useSession()
  const entries = ENTRIES.filter((entry) => isAdministrator || !entry.administratorsOnly)

  return (
    <nav
      aria-label="Main"
      className="border-sidebar-border bg-sidebar text-sidebar-foreground max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-10 max-md:border-t md:border-r"
    >
      <ul className="grid max-md:auto-cols-fr max-md:grid-flow-col max-md:py-1 md:sticky md:top-0 md:max-h-dvh md:gap-1.5 md:overflow-y-auto md:px-1.5 md:py-4">
        {entries.map(({ path, label, icon: Icon }) => (
          <li key={path}>
            <NavLink
              to={path}
              className="group flex min-h-touch flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-center text-[max(0.73rem,13px)] font-semibold focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-sidebar-ring aria-[current=page]:font-bold md:gap-1 md:py-1.5 md:text-[0.85rem]"
            >
              <span className="grid h-8 w-14 place-items-center rounded-lg group-hover:bg-sidebar-accent group-aria-[current=page]:bg-sidebar-primary group-aria-[current=page]:text-sidebar-primary-foreground md:h-10">
                <Icon aria-hidden className="size-6" />
              </span>
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
