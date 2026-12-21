import type { Account } from '@/api/authentication'
import type { User } from '@/api/users'
import { Fields } from '@/sample/fields'
import { newId } from '@/sample/ids'
import { administratorsOnly, created, invalid, Refusal, Reply, type Routes } from '@/sample/server'
import type { Store } from '@/sample/store'
import { byId } from '@/sample/views'

const ROLES = ['administrator', 'agent'] as const
const MIN_PASSWORD = 15

export function accountOf({ id, email, role, mustChangePassword }: User): Account {
  return { id, email, role, mustChangePassword }
}

/** Any password works: there is nothing to protect. */
export function signIn(store: Store, body: Record<string, unknown>): User {
  const email = String(body.email ?? '').trim().toLowerCase()
  const user = store.users.find((candidate) => candidate.email === email && candidate.active)
  if (!user || !body.password) {
    throw new Refusal(new Reply(401, { error: 'Invalid credentials.' }))
  }

  return user
}

export function accountRoutes(store: Store): Routes {
  return {
    'GET /api/me': ({ account }) => accountOf(account),
    'POST /api/me/password': ({ account, body }) => {
      const fields = new Fields(body)
      fields.text('currentPassword', 4096)
      checkPassword(fields, 'newPassword')
      fields.check()
      account.mustChangePassword = false
    },
    'GET /api/users': administratorsOnly(() =>
      [...store.users].sort((a, b) => a.email.localeCompare(b.email)),
    ),
    'GET /api/users/:id': administratorsOnly(({ params }) => byId(store.users, params.id)),
    'POST /api/users': administratorsOnly(({ body }) => {
      const fields = new Fields(body)
      const email = fields.text('email', 254).toLowerCase()
      const role = fields.oneOf('role', ROLES, 'Choose administrator or agent.')
      checkPassword(fields, 'temporaryPassword')
      if (email && !/^\S+@\S+\.\S+$/.test(email)) {
        fields.reject('email', 'This value is not a valid email address.')
      }
      if (store.users.some((user) => user.email === email)) {
        fields.reject('email', 'An account with this email already exists.')
      }
      fields.check()
      const user: User = {
        id: newId(),
        email,
        role,
        active: true,
        mustChangePassword: true,
        createdAt: new Date().toISOString(),
      }
      store.users.push(user)

      return created(user)
    }),
    'PATCH /api/users/:id': administratorsOnly(({ params, body, account }) => {
      const user = byId(store.users, params.id)
      if (user.id === account.id) {
        throw invalid(['role', 'You cannot change your own role. Ask another administrator.'])
      }
      if (body.role) user.role = body.role as User['role']
      if (typeof body.active === 'boolean') user.active = body.active

      return user
    }),
    'POST /api/users/:id/password': administratorsOnly(({ params, body }) => {
      const fields = new Fields(body)
      checkPassword(fields, 'temporaryPassword')
      fields.check()
      byId(store.users, params.id).mustChangePassword = true
    }),
  }
}

function checkPassword(fields: Fields, name: string): void {
  if (fields.text(name, 4096).length < MIN_PASSWORD) {
    fields.reject(name, `The password must be at least ${MIN_PASSWORD} characters.`)
  }
}
