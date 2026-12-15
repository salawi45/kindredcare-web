import type { ApiRequest } from '@/api/client'
import type { components } from '@/api/schema'

export type User = components['schemas']['UserAccountResponse']
export type Role = components['schemas']['Role']
export type NewUser = components['schemas']['CreateUserRequest']

export function listUsers(): ApiRequest<User[]> {
  return { method: 'GET', path: '/api/users' }
}

export function getUser(id: string): ApiRequest<User> {
  return { method: 'GET', path: `/api/users/${encodeURIComponent(id)}` }
}

export function createUser(user: NewUser): ApiRequest<User> {
  return { method: 'POST', path: '/api/users', body: user }
}
