import type { Account } from '@/api/authentication'

/** What the two roles are called on screen (D-042). */
export const ROLE_LABELS: Record<Account['role'], string> = {
  administrator: 'Admin',
  agent: 'Agent',
}
