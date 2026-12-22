import type { Facility } from '@/api/facilities'
import type {
  AssessmentKind,
  AssessmentOutcomes,
  Bed,
  ComplaintSource,
  ComplaintStepName,
  CompletionVoidReason,
  DocumentType,
  DrillKind,
  HouseStatusSummary,
  IncidentKind,
  IncidentNotice,
  InspectionVerdict,
  NewLicense,
  Requirement,
  ResidentContact,
  ResidentNoteKind,
  StaffWarningKind,
  TrainingDelivery,
} from '@/api/planned'
import type { Room } from '@/api/rooms'
import type { Shift } from '@/api/shifts'
import type { Stay } from '@/api/residents'
import type { EducationLevel } from '@/api/staff'
import type { CertificationType, Position } from '@/api/staffLists'
import type { User } from '@/api/users'
import type { Day } from '@/lib/days'
import type { Entry } from '@/sample/obligations'

/** What the sample API remembers, in memory only. Reloading the page starts it again. */

/** A dated link from a staff member to a house or a position. */
export interface AssignmentRow {
  id: string
  staffMemberId: string
  targetId: string
  startedOn: Day
  endedOn: Day | null
}

export interface StaffRow {
  id: string
  firstName: string
  lastName: string
  workEmail: string | null
  workPhone: string | null
  hireDate: Day
  separationDate: Day | null
  accountId: string | null
  createdAt: string
}

export interface CertificationRow {
  id: string
  staffMemberId: string
  typeId: string
  issuedOn: Day | null
  expiresOn: Day | null
}

export interface EducationRow {
  id: string
  staffMemberId: string
  level: EducationLevel
  institution: string | null
}

export interface ResidentRow {
  id: string
  firstName: string
  lastName: string
  preferredName: string | null
  dateOfBirth: Day
  createdAt: string
}

export interface StayRow {
  id: string
  residentId: string
  facilityId: string
  kind: Stay['kind']
  admittedOn: Day
  endedOn: Day | null
  endReason: Stay['endReason']
}

export interface RoomAssignmentRow {
  id: string
  stayId: string
  roomId: string
  bed: Bed
  startedOn: Day
  endedOn: Day | null
}

export interface NoteRow {
  id: string
  stayId: string
  kind: ResidentNoteKind
  day: Day
  body: string
  writtenAt: string
  writtenById: string
  voided: boolean
}

export interface DocumentRow {
  id: string
  typeId: string
  originalName: string
  mediaType: string
  size: number
  documentDate: Day | null
  uploadedAt: string
  uploadedById: string
  /** What it hangs on: `resident:id`, `staff:id`, `warning:id`, `entry:key`... */
  owner: string
  voided: boolean
}

export interface WarningRow {
  id: string
  staffMemberId: string
  kind: StaffWarningKind
  givenOn: Day
}

export interface FinalNoteRow {
  body: string
  updatedAt: string
  updatedById: string
}

/** Someone marked an entry done. `entry` is its key: item, subject and period. */
export interface CompletionRow {
  id: string
  entry: string
  doneOn: Day
  markedAt: string
  markedById: string
  voided: { reason: CompletionVoidReason; at: string; byId: string } | null
}

/** A note on an entry. `entry` is its key. */
export interface EntryNoteRow {
  id: string
  entry: string
  body: string
  writtenAt: string
  writtenById: string
  voided: boolean
}

export interface InspectionRow {
  id: string
  facilityId: string
  inspectedOn: Day
  subject: string
  inspector: string
  verdict: InspectionVerdict | null
  voided: boolean
}

export interface DrillRow {
  id: string
  shiftId: string
  heldOn: Day
  kind: DrillKind
  discussionOnly: boolean
  discussionReason: string | null
  participantIds: string[]
  residentCount: number
  scenario: string
  steps: string
  workedWell: string
  didNotWork: string
  improvements: string
  voided: boolean
}

export interface IncidentRow {
  id: string
  facilityId: string
  kind: IncidentKind
  happenedAt: string
  knownAt: string
  told: IncidentNotice[]
  voided: boolean
}

export interface ComplaintRow {
  id: string
  facilityId: string
  receivedFrom: ComplaintSource
  receivedOn: Day
  /** The day each step was done. */
  done: Partial<Record<ComplaintStepName, Day>>
  voided: boolean
}

export interface HospitalStayRow {
  id: string
  stayId: string
  leftOn: Day
  destination: string
  returnedOn: Day | null
  voided: boolean
}

export interface AssessmentRow extends AssessmentOutcomes {
  id: string
  residentId: string
  kind: AssessmentKind
  doneOn: Day
  doneById: string
  voided: boolean
}

export interface TrainingRow {
  id: string
  name: string
  heldOn: Day
  hours: number
  content: string
  delivery: TrainingDelivery
  participantIds: string[]
  voided: boolean
}

export interface FileReviewRow {
  id: string
  staffMemberId: string
  reviewedOn: Day
  reviewedById: string
  lines: {
    typeId: string
    onFile: boolean
    followUp: { ownerId: string; dueOn: Day; closedOn: Day | null } | null
  }[]
  voided: boolean
}

export interface LicenseRow extends NewLicense {
  id: string
  facilityId: string
  recordedAt: string
  recordedById: string
  voided: boolean
}

export interface HouseStatusRow extends HouseStatusSummary {
  facilityId: string
  voided: boolean
}

/** One person on one shift on one day, with the residents they look after. */
export interface ShiftAssignmentRow {
  id: string
  staffMemberId: string
  shiftId: string
  worksOn: Day
  planned: boolean
  worked: boolean | null
  replacesId: string | null
  residentIds: string[]
  voided: boolean
}

export type RequirementRow = Omit<
  Requirement,
  'positions' | 'facilities' | 'documentTypes'
> & {
  positionIds: string[]
  facilityIds: string[]
  documentTypeIds: string[]
  /** Calendar periods count from here. */
  startsOn: Day
  /**
   * For an item added or changed while the app runs: nobody owes it for a time before this
   * day. The seeded ones count from each person's own start.
   */
  countsFrom: Day | null
}

export interface Store {
  users: User[]
  facilities: Facility[]
  rooms: (Room & { facilityId: string })[]
  shifts: (Shift & { facilityId: string })[]
  positions: Position[]
  certificationTypes: CertificationType[]
  staff: StaffRow[]
  houseAssignments: AssignmentRow[]
  positionAssignments: AssignmentRow[]
  certifications: CertificationRow[]
  education: EducationRow[]
  warnings: WarningRow[]
  finalNotes: Map<string, FinalNoteRow>
  residents: ResidentRow[]
  stays: StayRow[]
  roomAssignments: RoomAssignmentRow[]
  contacts: (ResidentContact & { residentId: string })[]
  notes: NoteRow[]
  documentTypes: DocumentType[]
  documents: DocumentRow[]
  shiftAssignments: ShiftAssignmentRow[]
  requirements: RequirementRow[]
  completions: CompletionRow[]
  /** What was done under an item before its timing changed. */
  pastEntries: Entry[]
  entryNotes: EntryNoteRow[]
  inspections: InspectionRow[]
  /** The inspection used as proof of an entry, by the key of the entry. */
  proofs: Map<string, string>
  drills: DrillRow[]
  incidents: IncidentRow[]
  complaints: ComplaintRow[]
  hospitalStays: HospitalStayRow[]
  assessments: AssessmentRow[]
  trainings: TrainingRow[]
  fileReviews: FileReviewRow[]
  licenses: LicenseRow[]
  houseStatuses: HouseStatusRow[]
}
