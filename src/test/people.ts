import type { Account } from '@/api/authentication'

/** Synthetic accounts. */
export const admin: Account = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'admin@example.test',
  role: 'administrator',
  mustChangePassword: false,
}

export const agent: Account = {
  id: '00000000-0000-4000-8000-000000000002',
  email: 'agent@example.test',
  role: 'agent',
  mustChangePassword: false,
}
