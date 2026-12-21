import { addDays } from '@/lib/days'
import { entriesUntil } from '@/sample/obligations'
import type { Routes } from '@/sample/server'
import type { Store } from '@/sample/store'
import { entrySummary, today } from '@/sample/views'

/** How far ahead, and how far back, the page of one person looks. */
const DAYS_AHEAD = 60
const DAYS_BACK = 30

export function obligationRoutes(store: Store): Routes {
  return {
    'GET /api/obligations': ({ query }) => {
      const staffMemberId = query.get('staffMemberId')
      const residentId = query.get('residentId')

      return entriesUntil(store, addDays(today(), DAYS_AHEAD), today())
        .filter(
          (entry) =>
            (staffMemberId === null || entry.staffMemberId === staffMemberId) &&
            (residentId === null || entry.residentId === residentId) &&
            (entry.doneOn === null || entry.doneOn >= addDays(today(), -DAYS_BACK)),
        )
        .sort((a, b) => a.dueOn.localeCompare(b.dueOn))
        .map((entry) => entrySummary(store, entry))
    },
  }
}
