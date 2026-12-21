import { addDays, type Day } from '@/lib/days'
import { idOf } from '@/sample/ids'
import { ADMIN } from '@/sample/seed/accounts'
import { addSampleDocument } from '@/sample/seed/documents'
import { HOUSE_1, HOUSE_2 } from '@/sample/seed/houses'
import type { Store } from '@/sample/store'

/** House, name, ends in so many days, and the renewal starts so many days before. */
const LICENSES: [house: 1 | 2, name: string, ends: number, start: number][] = [
  [1, 'State assisted living license', 402, 90],
  [1, 'County group home license', 290, 60],
  [1, 'Fire code permit', 38, 60],
  [1, 'Fire code permit', -327, 60],
  [2, 'State assisted living license', 74, 90],
  [2, 'County group home license', 296, 60],
  [2, 'Fire code permit', 131, 60],
  [2, 'Food service permit', -8, 30],
]

export function seedLicenses(store: Store, today: Day): void {
  for (const [house, name, ends, startDaysBefore] of LICENSES) {
    const id = idOf('license', house, name, ends)
    const effectiveOn = addDays(today, ends - 365)
    // One that lasts longer than a year began before it was in the list.
    const recordedOn = effectiveOn > today ? addDays(today, -30) : effectiveOn
    store.licenses.push({
      id,
      facilityId: house === 1 ? HOUSE_1 : HOUSE_2,
      name,
      effectiveOn: recordedOn,
      expiresOn: addDays(today, ends),
      startDaysBefore,
      recordedAt: `${recordedOn}T15:10:00Z`,
      recordedById: ADMIN,
      voided: false,
    })
    addSampleDocument(store, `license:${id}`, 'License or permit', recordedOn)
  }
}

/** House II was closed once, before anyone who lives there now moved in. */
export function seedHouseStatuses(store: Store, today: Day): void {
  const closed = idOf('house status', 2, 'closed')
  store.houseStatuses.push(
    {
      id: closed,
      facilityId: HOUSE_2,
      status: 'temporarily_closed',
      reason: 'Works on the roof.',
      startedOn: addDays(today, -905),
      expectedReopeningOn: addDays(today, -850),
      voided: false,
    },
    {
      id: idOf('house status', 2, 'open'),
      facilityId: HOUSE_2,
      status: 'open',
      reason: null,
      startedOn: addDays(today, -842),
      expectedReopeningOn: null,
      voided: false,
    },
  )
  addSampleDocument(store, `closure:${closed}`, 'Notice to the state', addDays(today, -907))
  addSampleDocument(store, `closure:${closed}`, 'Answer from the state', addDays(today, -899))
}
