import type { Account } from '@/api/authentication'
import type { User } from '@/api/users'
import { fakeApi, json, noContent } from '@/test/fakeApi'
import { admin } from '@/test/people'

/** Synthetic users. The first one is the signed-in admin. */
export const self: User = { ...admin, active: true, createdAt: '2026-12-10T15:30:00Z' }
export const cara: User = {
  id: '00000000-0000-4000-8000-0000000000b1',
  email: 'cara@example.test',
  role: 'agent',
  active: true,
  mustChangePassword: false,
  createdAt: '2026-12-11T15:30:00Z',
}
export const dana: User = {
  ...cara,
  id: '00000000-0000-4000-8000-0000000000b2',
  email: 'dana@example.test',
  active: false,
  mustChangePassword: true,
}
export const omar: User = {
  ...cara,
  id: '00000000-0000-4000-8000-0000000000b3',
  email: 'omar@example.test',
  role: 'administrator',
}

export function usersApi(account: Account = admin) {
  const users = [self, cara, dana, omar]
  const api = fakeApi({
    'GET /api/me': () => json(200, account),
    'POST /api/logout': noContent,
    'GET /api/facilities': () => json(200, []),
    'GET /api/users': () => json(200, users),
  })
  for (const user of users) {
    api.on(`GET /api/users/${user.id}`, () => json(200, user))
  }

  return api
}
