import type { ApiRequest } from '@/api/client'
import type {
  FileReview,
  FileReviewSummary,
  FollowUpChange,
  NewFileReview,
} from '@/api/planned'

function reviewPath(id: string): `/api/${string}` {
  return `/api/file-reviews/${encodeURIComponent(id)}`
}

/** Latest first. */
export function listFileReviews(): ApiRequest<FileReviewSummary[]> {
  return { method: 'GET', path: '/api/file-reviews' }
}

export function getFileReview(id: string): ApiRequest<FileReview> {
  return { method: 'GET', path: reviewPath(id) }
}

export function createFileReview(review: NewFileReview): ApiRequest<FileReview> {
  return { method: 'POST', path: '/api/file-reviews', body: review }
}

export function voidFileReview(id: string): ApiRequest<FileReview> {
  return { method: 'PATCH', path: reviewPath(id), body: { voided: true } }
}

/** Who brings a missing paper and by when, or the day it came. */
export function changeFollowUp(
  id: string,
  documentTypeId: string,
  change: FollowUpChange,
): ApiRequest<FileReview> {
  return {
    method: 'PATCH',
    path: `${reviewPath(id)}/follow-ups/${encodeURIComponent(documentTypeId)}`,
    body: change,
  }
}
