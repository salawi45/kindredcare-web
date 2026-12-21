import type { ApiRequest } from '@/api/client'
import type {
  NewDocument,
  NewTraining,
  StoredDocument,
  Training,
  TrainingSummary,
} from '@/api/planned'

function trainingPath(id: string): `/api/${string}` {
  return `/api/trainings/${encodeURIComponent(id)}`
}

/** Latest first. For one person: the ones they completed. */
export function listTrainings(staffMemberId?: string): ApiRequest<TrainingSummary[]> {
  const query = staffMemberId ? `?${new URLSearchParams({ staffMemberId })}` : ''

  return { method: 'GET', path: `/api/trainings${query}` }
}

export function getTraining(id: string): ApiRequest<Training> {
  return { method: 'GET', path: trainingPath(id) }
}

export function createTraining(training: NewTraining): ApiRequest<Training> {
  return { method: 'POST', path: '/api/trainings', body: training }
}

export function updateTraining(
  id: string,
  change: NewTraining | { voided: true },
): ApiRequest<Training> {
  return { method: 'PATCH', path: trainingPath(id), body: change }
}

export function addTrainingDocument(
  id: string,
  document: NewDocument,
): ApiRequest<StoredDocument> {
  return { method: 'POST', path: `${trainingPath(id)}/documents`, body: document }
}
