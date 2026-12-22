import { listFacilities, type Facility } from '@/api/facilities'
import { listClosures } from '@/api/houseStatuses'
import { getDashboard } from '@/api/obligations'
import type { Dashboard, HouseClosure } from '@/api/planned'
import { CardRow, CardRows, CardSection, Loaded } from '@/components/CardSection'
import { PageTop } from '@/components/PageTop'
import { ExpiringCard } from '@/features/home/ExpiringCard'
import { HouseToday } from '@/features/home/HouseToday'
import { together, useLoad } from '@/hooks/useLoad'
import { longDay } from '@/lib/days'
import { todayAt } from '@/lib/houses'
import { calledName } from '@/lib/people'

/** What needs someone today, for each house. Counts and dates only (D-047). */
export function HomePage() {
  const houses = useLoad(listFacilities())
  const load = together(houses, useLoad(getDashboard()), useLoad(listClosures()))
  const today = houses.result?.ok ? todayAt(houses.result.data) : null

  return (
    <>
      <PageTop title="Home" detail={today && longDay(today)} />
      <Loaded load={load}>
        {([loaded, dashboard, closures]) => (
          <Today houses={loaded} dashboard={dashboard} closures={closures} />
        )}
      </Loaded>
    </>
  )
}

interface TodayProps {
  houses: Facility[]
  dashboard: Dashboard
  closures: HouseClosure[]
}

function Today({ houses, dashboard, closures }: TodayProps) {
  const { month, expiring, withoutPosition } = dashboard
  if (dashboard.houses.length === 0) return <p>There are no locations yet.</p>

  return (
    <>
      <div className="grid gap-x-6 gap-y-8 lg:grid-cols-2">
        {dashboard.houses.map((house) => (
          <HouseToday
            key={house.facility.id}
            house={house}
            closure={closures.find(({ facility }) => facility.id === house.facility.id)}
            month={month}
            today={todayAt(houses, house.facility.id)}
          />
        ))}
      </div>
      {expiring && <ExpiringCard records={expiring} today={todayAt(houses)} />}
      {withoutPosition.length > 0 && (
        <CardSection title="Active staff with no position">
          <p className="px-5 pb-4 text-muted-foreground">
            Some items are asked by position, so these people don't get them yet.
          </p>
          <CardRows>
            {withoutPosition.map((person) => (
              <CardRow key={person.id} to={`/staff/${person.id}`} title={calledName(person)} />
            ))}
          </CardRows>
        </CardSection>
      )}
    </>
  )
}
