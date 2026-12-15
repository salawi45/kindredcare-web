import type { ApiRequest } from '@/api/client'
import type { components, operations } from '@/api/schema'

export type Account = components['schemas']['AccountResponse']
export type Credentials =
  operations['login']['requestBody']['content']['application/json']
export type PasswordChange = components['schemas']['ChangeOwnPasswordRequest']

export function login(credentials: Credentials): ApiRequest<Account> {
  return { method: 'POST', path: '/api/login', body: credentials }
}

export function getMe(): ApiRequest<Account> {
  return { method: 'GET', path: '/api/me' }
}

export function logout(): ApiRequest<void> {
  return { method: 'POST', path: '/api/logout' }
}

export function changeOwnPassword(change: PasswordChange): ApiRequest<void> {
  return { method: 'POST', path: '/api/me/password', body: change }
}
