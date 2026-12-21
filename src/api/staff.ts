import type { ApiRequest } from '@/api/client'
import type { FinalNote, NewStaffWarning, StaffWarning } from '@/api/planned'
import type { components } from '@/api/schema'

type Schemas = components['schemas']

export type StaffMember = Schemas['StaffMemberResponse']
export type NewStaffMember = Schemas['CreateStaffMemberRequest']
export type StaffMemberChanges = Schemas['UpdateStaffMemberRequest']
export type HouseAssignment = Schemas['FacilityAssignmentResponse']
export type PositionAssignment = Schemas['PositionAssignmentResponse']
export type Certification = Schemas['CertificationResponse']
export type Education = Schemas['EducationResponse']
export type EducationLevel = Education['level']

/** The four lists of a staff record. Each change answers with the whole record. */
type Part = 'facility-assignments' | 'position-assignments' | 'certifications' | 'education'

interface NewParts {
  'facility-assignments': Schemas['CreateFacilityAssignmentRequest']
  'position-assignments': Schemas['CreatePositionAssignmentRequest']
  certifications: Schemas['CreateCertificationRequest']
  education: Schemas['CreateEducationRequest']
}

interface PartChanges {
  'facility-assignments': Schemas['UpdateFacilityAssignmentRequest']
  'position-assignments': Schemas['UpdatePositionAssignmentRequest']
  certifications: Schemas['UpdateCertificationRequest']
  education: Schemas['UpdateEducationRequest']
}

function staffPath(id: string): `/api/${string}` {
  return `/api/staff-members/${encodeURIComponent(id)}`
}

/** Everyone, active and inactive, by last name. */
export function listStaff(): ApiRequest<StaffMember[]> {
  return { method: 'GET', path: '/api/staff-members' }
}

export function getStaffMember(id: string): ApiRequest<StaffMember> {
  return { method: 'GET', path: staffPath(id) }
}

export function createStaffMember(person: NewStaffMember): ApiRequest<StaffMember> {
  return { method: 'POST', path: '/api/staff-members', body: person }
}

export function updateStaffMember(
  id: string,
  changes: StaffMemberChanges,
): ApiRequest<StaffMember> {
  return { method: 'PATCH', path: staffPath(id), body: changes }
}

export function addToStaffMember<P extends Part>(
  id: string,
  part: P,
  entry: NewParts[P],
): ApiRequest<StaffMember> {
  return { method: 'POST', path: `${staffPath(id)}/${part}`, body: entry }
}

/** `voided: true` takes away an entry made by mistake. */
export function changeOfStaffMember<P extends Part>(
  id: string,
  part: P,
  entryId: string,
  changes: PartChanges[P],
): ApiRequest<StaffMember> {
  return {
    method: 'PATCH',
    path: `${staffPath(id)}/${part}/${encodeURIComponent(entryId)}`,
    body: changes,
  }
}

/** Administrators only (D-068). */
export function listWarnings(id: string): ApiRequest<StaffWarning[]> {
  return { method: 'GET', path: `${staffPath(id)}/warnings` }
}

export function addWarning(id: string, warning: NewStaffWarning): ApiRequest<StaffWarning> {
  return { method: 'POST', path: `${staffPath(id)}/warnings`, body: warning }
}

export function voidWarning(id: string, warningId: string): ApiRequest<StaffWarning[]> {
  return {
    method: 'PATCH',
    path: `${staffPath(id)}/warnings/${encodeURIComponent(warningId)}`,
    body: { voided: true },
  }
}

/** Administrators only (D-068). */
export function getFinalNote(id: string): ApiRequest<FinalNote> {
  return { method: 'GET', path: `${staffPath(id)}/final-note` }
}

/** An empty body clears it. */
export function saveFinalNote(id: string, body: string): ApiRequest<FinalNote> {
  return { method: 'PATCH', path: `${staffPath(id)}/final-note`, body: { body } }
}
