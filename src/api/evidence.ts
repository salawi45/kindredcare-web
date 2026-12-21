import type { ApiRequest } from '@/api/client'
import type { EvidenceExport, EvidenceFile, EvidenceRequest } from '@/api/planned'

/** The files a pack would hold. Nothing is made yet. */
export function listEvidenceFiles(request: EvidenceRequest): ApiRequest<EvidenceFile[]> {
  return { method: 'GET', path: `/api/evidence-files?${new URLSearchParams({ ...request })}` }
}

/** Makes the pack. Who made it, when and for what is recorded, like any opening. */
export function createEvidenceExport(request: EvidenceRequest): ApiRequest<EvidenceExport> {
  return { method: 'POST', path: '/api/evidence-exports', body: request }
}

export function getEvidenceContent(id: string): ApiRequest<Blob> {
  return {
    method: 'GET',
    path: `/api/evidence-exports/${encodeURIComponent(id)}/content`,
    as: 'file',
  }
}
