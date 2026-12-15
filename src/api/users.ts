import type { ApiRequest } from '@/api/client'
import type { components } from '@/api/schema'

export type User = components['schemas']['UserAccountResponse']
export type Role = components['schemas']['Role']
export type NewUser = components['schemas']['CreateUserRequest']
export type UserChanges = components['schemas']['UpdateUserRequest']
export type PasswordReset = components['schemas']['ResetPasswordRequest']

export function listUsers(): ApiRequest<User[]> {
  return { method: 'GET', path: '/api/users' }
}

export function getUser(id: string): ApiRequest<User> {
  return { method: 'GET', path: `/api/users/${encodeURIComponent(id)}` }
}

export function createUser(user: NewUser): ApiRequest<User> {
  return { method: 'POST', path: '/api/users', body: user }
}

/** A field left out stays as it is. */
export function updateUser(id: string, changes: UserChanges): ApiRequest<User> {
  return { method: 'PATCH', path: `/api/users/${encodeURIComponent(id)}`, body: changes }
}

export function resetPassword(id: string, reset: PasswordReset): ApiRequest<void> {
  return {
    method: 'POST',
    path: `/api/users/${encodeURIComponent(id)}/password`,
    body: reset,
  }
}
