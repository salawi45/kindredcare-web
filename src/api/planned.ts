/**
 * What the API doesn't have yet (D-067).
 *
 * The screens are built ahead of it, on these types, and only sample mode answers them
 * (`src/sample/`). Names follow `DATA_MODEL.md` in the docs repo. Each type here is replaced by
 * the contract's own, from `src/api/schema.ts`, when its endpoint lands.
 */

/** A resident, as named next to something else. */
export interface ResidentName {
  id: string
  firstName: string
  lastName: string
  preferredName: string | null
}

export interface StaffName {
  id: string
  firstName: string
  lastName: string
}

/** Who wrote or added something: their login. */
export interface Author {
  id: string
  email: string
}

export interface Named {
  id: string
  name: string
}

// Rooms and beds of residents (M3-T05)

export type Bed = 1 | 2

/** A room and a bed of one stay, with dates. A change of room adds one and ends the last. */
export interface RoomAssignment {
  id: string
  residencyId: string
  room: Named
  bed: Bed
  startedOn: string
  /** The day they leave it. Someone else can move in that day. null while they are in it. */
  endedOn: string | null
}

export interface NewRoomAssignment {
  roomId: string
  bed: Bed
  startedOn: string
}

export interface OccupancyBed {
  bed: Bed
  /** Who has the bed on that day. null when it is free. */
  resident: ResidentName | null
  startedOn: string | null
  endedOn: string | null
  /** When someone else takes the bed later, their first day. */
  nextStartsOn: string | null
  /** They are at the hospital since this day. The bed stays theirs. */
  awaySince: string | null
}

export interface OccupancyRoom {
  id: string
  name: string
  beds: OccupancyBed[]
}

/** Who has which bed of a location on one day. */
export interface Occupancy {
  facility: Named
  on: string
  /** Active rooms only. */
  rooms: OccupancyRoom[]
  /** People who live there that day and have no room yet. */
  withoutRoom: ResidentName[]
}

// Contacts of a resident (M3-T02)

export type ContactAuthority =
  | 'health_care_agent'
  | 'guardian'
  | 'power_of_attorney'
  | 'pays_bills'

export interface ResidentContact {
  id: string
  name: string
  relationship: string
  phone: string
  email: string | null
  /** 1 is called first. null when they are not to be called in an emergency. */
  emergencyOrder: number | null
  authority: ContactAuthority | null
}

export type NewResidentContact = Omit<ResidentContact, 'id'>

// Notes on a resident (M3-T04, D-063)

export type ResidentNoteKind = 'admission' | 'day'

export interface ResidentNote {
  id: string
  residencyId: string
  kind: ResidentNoteKind
  /** The day it is about, which can be ahead. */
  day: string
  body: string
  writtenAt: string
  writtenBy: Author
}

export interface NewResidentNote {
  kind: ResidentNoteKind
  day: string
  body: string
}

/** A note in the list of one location for one day. */
export interface HouseNote extends ResidentNote {
  resident: ResidentName
}

// Files (F2-T12, M3-T03, M2-T07)

/**
 * Who may open a file. `staff_health` is for administrators only (D-061). So is
 * `staff_private`, which `DATA_MODEL.md` doesn't have yet: warnings and probation (D-068).
 */
export type AccessClass =
  | 'standard'
  | 'staff_file'
  | 'staff_health'
  | 'staff_private'
  | 'resident'
  | 'resident_health'

export interface DocumentType extends Named {
  accessClass: AccessClass
  /** Whose files it is offered for. Not in `DATA_MODEL.md` yet. */
  usedFor:
    | 'staff'
    | 'resident'
    | 'facility'
    | 'drill'
    | 'incident'
    | 'complaint'
    | 'training'
    | 'closure'
}

/** One uploaded file, described. An agent never gets one that only administrators open. */
export interface StoredDocument {
  id: string
  type: DocumentType
  originalName: string
  mediaType: string
  size: number
  /** The date on the paper. */
  documentDate: string | null
  uploadedAt: string
  uploadedBy: Author
}

/**
 * The description that goes with an upload. The real endpoint takes the bytes too, as
 * multipart. Sample mode never reads them.
 */
export interface NewDocument {
  documentTypeId: string
  originalName: string
  mediaType: string
  size: number
  documentDate: string | null
}

// Warnings, probation and the final note of a staff member: administrators only (D-068)

export type StaffWarningKind = 'verbal_warning' | 'written_warning' | 'probation'

export interface StaffWarning {
  id: string
  kind: StaffWarningKind
  givenOn: string
  document: StoredDocument | null
}

export interface NewStaffWarning {
  kind: StaffWarningKind
  givenOn: string
  document: NewDocument | null
}

/** Written when someone leaves. It can be changed later. */
export interface FinalNote {
  /** null while there is none. */
  body: string | null
  updatedAt: string | null
  updatedBy: Author | null
}

// Compliance entries (M2-T08, M2-T09)

export type ObligationState = 'overdue' | 'due' | 'upcoming' | 'done'

/** Who an entry is for. Exactly one of the three. */
export interface ObligationSubject {
  staffMember: StaffName | null
  resident: ResidentName | null
  /** The house itself. */
  facility: Named | null
  /** For what each shift of a house owes, such as a drill. */
  shift: Named | null
}

/** One item, for one person, one resident or one house, for one period. */
export interface ObligationSummary {
  id: string
  requirement: Named
  subject: ObligationSubject
  /** The houses it counts for: one, or both for someone assigned to both. */
  facilities: Named[]
  /** "January 2027". null for something done once. */
  period: string | null
  dueOn: string
  /** Worked out from today's date, never stored. */
  state: ObligationState
  doneOn: string | null
}

// Compliance items (M2-T08, D-032, D-046)

export type RequirementArea =
  | 'personnel_file'
  | 'training'
  | 'staff_health'
  | 'license'
  | 'premises'
  | 'drill'
  | 'resident'

export type CalendarPeriod = 'week' | 'month' | 'quarter' | 'half_year' | 'year'

/** When an item is due. A small fixed set, not a rule engine. */
export type RequirementRule =
  /** Once, so many days after the hire date or the move-in date. */
  | { type: 'after_start'; days: number }
  /** One entry per calendar period, whether or not the last one was done. */
  | { type: 'every'; period: CalendarPeriod }
  /** Again so many days after it was last done. The first time counts from the start. */
  | { type: 'after_last'; days: number; firstDays: number }
  /**
   * Follows a certification on the staff record: once, 30 days after the start, then on the
   * expiry date of each one recorded. A person marks each entry done (D-069).
   */
  | { type: 'until_expiry'; certificationTypeId: string }
  /** The same day every year. */
  | { type: 'yearly'; month: number; day: number }
  /** Once, on a date of its own. */
  | { type: 'once_on'; dueOn: string }
  /** So many days after each return from the hospital. */
  | { type: 'after_return'; days: number }

export type RequirementTarget = 'staff' | 'facility' | 'shift' | 'resident'

export type SourceClass =
  | 'regulation'
  | 'state_form'
  | 'county'
  | 'facility_policy'
  | 'agency_promise'

export interface Requirement {
  id: string
  name: string
  description: string
  area: RequirementArea
  appliesTo: RequirementTarget
  /** Only people in these positions. Empty means everyone. */
  positions: Named[]
  /** Only these houses. Empty means every house. */
  facilities: Named[]
  rule: RequirementRule
  /** The files that prove it. */
  documentTypes: Named[]
  sourceClass: SourceClass
  citation: string | null
  /** null until someone validates it. */
  validatedBy: string | null
  validatedOn: string | null
  active: boolean
}

/** What the form of an item sends. Positions and houses are ids. */
export interface NewRequirement
  extends Omit<Requirement, 'id' | 'positions' | 'facilities' | 'documentTypes' | 'active'> {
  positionIds: string[]
  facilityIds: string[]
  documentTypeIds: string[]
}

// One entry (M2-T09, M2-T10, D-046, D-047)

export interface ObligationNote {
  id: string
  body: string
  writtenAt: string
  writtenBy: Author
}

/** Someone marked the entry done. */
export interface Completion {
  id: string
  doneOn: string
  markedAt: string
  markedBy: Author
}

export type CompletionVoidReason = 'by_mistake' | 'wrong_day' | 'wrong_proof'

/** A certificate on the staff record, as an entry about one names it. */
export interface CertificateOnRecord {
  id: string
  type: Named
  /** The effective date. null when none was recorded. */
  issuedOn: string | null
  expiresOn: string
}

/** Marked done, then taken back. It is kept. */
export interface VoidedCompletion extends Completion {
  voidReason: CompletionVoidReason
  voidedAt: string
  voidedBy: Author
}

export interface Obligation extends ObligationSummary {
  /** The item, with what it asks. */
  requirement: Requirement
  /**
   * An employee's medical item, seen by an agent: only its dates and whether it is done
   * (D-061). The lists below are then empty.
   */
  restricted: boolean
  documents: StoredDocument[]
  notes: ObligationNote[]
  /**
   * Who marked it done, and when. null while it is open. Only a person marks an entry done,
   * also one about a certificate: recording a newer one closes nothing (D-069).
   */
  completion: Completion | null
  /**
   * For an item that follows a certificate: the newer one on the staff record, which it can be
   * marked done with. Without one it can't be. null for other items.
   */
  newerCertificate: CertificateOnRecord | null
  voidedCompletions: VoidedCompletion[]
  /** The drills recorded for this shift and this period. */
  drills: DrillSummary[]
  /** A logged inspection used as proof. It never marks the entry done. */
  provenBy: InspectionSummary | null
  /** The same item for the same person or house, at other times. */
  others: ObligationSummary[]
}

// Inspection log (M2-T11, D-057)

/** As written on the report, never worked out. */
export type InspectionVerdict = 'passed' | 'points_to_fix' | 'failed'

export interface InspectionSummary {
  id: string
  facility: Named
  inspectedOn: string
  /** What it was about. */
  subject: string
  /** The company or agency that came. */
  inspector: string
  /** null until the report is in. */
  verdict: InspectionVerdict | null
}

export interface Inspection extends InspectionSummary {
  documents: StoredDocument[]
  /** The entries it is used on as proof. */
  proves: ObligationSummary[]
}

export interface NewInspection extends Omit<InspectionSummary, 'id' | 'facility'> {
  facilityId: string
}

// Home (M2-T12)

export interface HouseDashboard {
  facility: Named
  /** Entries due this month, and older ones that were still open. */
  total: number
  done: number
  overdue: number
  due: number
  upcoming: number
  /** The first few that are late, the oldest first. */
  firstOverdue: ObligationSummary[]
}

/** Something with an expiry date: a certificate of a person, or a license of a house. */
export interface ExpiringRecord {
  id: string
  name: string
  staffMember: StaffName | null
  facility: Named | null
  expiresOn: string
}

export interface Dashboard {
  month: string
  houses: HouseDashboard[]
  /** What ends in the next 90 days. null for agents. */
  expiring: ExpiringRecord[] | null
  /** Active staff with no position, so no item reaches them. */
  withoutPosition: StaffName[]
}

// The staff schedule (M2-T06, M2-T14, D-060, D-066, D-068)

/** A shift of a house, as the schedule shows it. */
export interface ShiftHours extends Named {
  /** `HH:MM`, in the house's own time. */
  startsAt: string
  endsAt: string
  endsNextDay: boolean
  peopleNeeded: number
}

/** One person on one shift on one day. */
export interface ShiftAssignment {
  id: string
  staffMember: StaffName
  /** What they are on that day. */
  positions: Named[]
  givesCare: boolean
  /** The houses they are assigned to that day. */
  houses: Named[]
  /** Their last day was before this one, so they count as a gap. */
  inactive: boolean
  /** On the schedule before the shift started. */
  planned: boolean
  /** null until someone marks it, once the shift has started. */
  worked: boolean | null
  /** The assignment of the person they came instead of. */
  replacesId: string | null
}

/** One shift on one day. It never names a resident: only how many have no caregiver. */
export interface ScheduledShift {
  shift: ShiftHours
  /** The day it starts. A night shift belongs to the evening it starts. */
  day: string
  started: boolean
  people: ShiftAssignment[]
  /** People who give care and are expected, or came. */
  caregivers: number
  /** Whether one of them has a current certificate of the kind each shift needs, such as CPR. */
  hasCertificate: boolean
  /** Residents there that day with nobody to look after them. Not those at the hospital. */
  residentsWithoutCaregiver: number
}

export interface Schedule {
  facility: Named
  from: string
  to: string
  shifts: ScheduledShift[]
}

/** A resident on one shift, and who looks after them. */
export interface ShiftResident {
  resident: ResidentName
  /** "Room 2, bed 1". null when they have no room yet. */
  room: string | null
  /** At the hospital on that day, since this day. They need no caregiver, and have none. */
  atHospitalSince: string | null
  shiftAssignmentId: string | null
}

/** One shift with its residents. Opening it is reading a list of residents. */
export interface ShiftPlan extends ScheduledShift {
  facility: Named
  residents: ShiftResident[]
}

export interface NewShiftAssignment {
  facilityShiftId: string
  worksOn: string
  staffMemberId: string
  /** The assignment of someone who did not work. */
  replacesId: string | null
}

/** What happened when a week was copied. */
export interface ScheduleCopy {
  copied: number
  /** People who could not be put on the same shift. */
  leftOut: {
    staffMember: StaffName
    shift: Named
    day: string
    reason: 'inactive' | 'other_shift' | 'retired_shift'
  }[]
}

/** Every shift of a month that has started, with who was planned and who worked. */
export interface AttendanceReport {
  facility: Named
  month: string
  shifts: ScheduledShift[]
}

// Drills (M2b, D-064)

export type DrillKind = 'fire' | 'disaster' | 'orientation'

export interface DrillSummary {
  id: string
  facility: Named
  shift: Named
  heldOn: string
  kind: DrillKind
  /** Talked through, with nobody moved. */
  discussionOnly: boolean
}

/** One drill, on one shift. The regulation asks for each of the written answers. */
export interface Drill extends DrillSummary {
  discussionReason: string | null
  participants: StaffName[]
  /** Only how many. Never who, and never why someone did not take part. */
  residentCount: number
  scenario: string
  steps: string
  workedWell: string
  didNotWork: string
  improvements: string
  documents: StoredDocument[]
  /** The entry of the same shift and period. Recording a drill never marks it done. */
  entry: ObligationSummary | null
}

export interface NewDrill
  extends Omit<Drill, 'id' | 'facility' | 'shift' | 'participants' | 'documents' | 'entry'> {
  facilityShiftId: string
  participantIds: string[]
}

// Incidents and complaints (M3b, D-064, D-065)

export type IncidentKind =
  | 'death'
  | 'missing'
  | 'assault'
  | 'injury_or_fall'
  | 'abuse_or_neglect'
  | 'treatment_error'
  | 'emergency'
  | 'serious_harm'

/** Who can be told. A fixed list, so no name is ever typed. */
export type IncidentRecipient =
  | 'family'
  | 'doctor'
  | 'delegating_nurse'
  | 'manager'
  | 'state'
  | 'police'
  | 'ombudsman'
  | 'adult_protection'

export interface IncidentSummary {
  id: string
  facility: Named
  kind: IncidentKind
  happenedAt: string
  /** The 24 hours count from here. */
  knownAt: string
  reportDueAt: string
  /** When the first report was uploaded. null until then. */
  reportedAt: string | null
}

/** The times and the report. What happened stays in the report (hard rule 15). */
export interface Incident extends IncidentSummary {
  documents: StoredDocument[]
  told: IncidentNotice[]
}

export interface IncidentNotice {
  id: string
  recipient: IncidentRecipient
  toldAt: string
}

export interface NewIncident {
  facilityId: string
  kind: IncidentKind
  happenedAt: string
  knownAt: string
}

export type ComplaintSource = 'resident' | 'family' | 'staff'

export type ComplaintStepName = 'answer' | 'investigation' | 'written_result'

export interface ComplaintStep {
  name: ComplaintStepName
  dueOn: string
  doneOn: string | null
}

export interface ComplaintSummary {
  id: string
  facility: Named
  receivedFrom: ComplaintSource
  receivedOn: string
  steps: ComplaintStep[]
}

export interface Complaint extends ComplaintSummary {
  documents: StoredDocument[]
}

export interface NewComplaint {
  facilityId: string
  receivedFrom: ComplaintSource
  receivedOn: string
}

// Hospital stays and assessments of a resident (M3b, D-064)

/** Away at the hospital. The stay and the room go on. */
export interface HospitalStay {
  id: string
  leftOn: string
  destination: string
  /** null while they are away. */
  returnedOn: string | null
  /** The assessment asked for after the return. null while they are away. */
  entry: ObligationSummary | null
}

export type NewHospitalStay = Omit<HospitalStay, 'id' | 'entry'>

export type AssessmentKind =
  | 'full'
  | 'six_month_review'
  | 'nurse_visit'
  | 'medication_review'
  | 'after_hospital'

/** Outcomes only. Everything else stays on the signed form. */
export interface AssessmentOutcomes {
  levelOfCare: 1 | 2 | 3
  awakeAtNight: boolean
  medication: 'alone' | 'with_help' | 'given_by_staff'
  decisionCapacity: 'own_decisions' | 'some_decisions' | 'someone_else'
}

export interface AssessmentSummary extends AssessmentOutcomes {
  id: string
  kind: AssessmentKind
  doneOn: string
  doneBy: StaffName
}

export interface Assessment extends AssessmentSummary {
  resident: ResidentName
  documents: StoredDocument[]
}

export interface NewAssessment extends Omit<AssessmentSummary, 'id' | 'doneBy'> {
  doneById: string
}

// The pack for an inspector (M2b, D-034). Administrators only.

export type EvidenceScope = 'facility' | 'staff' | 'resident' | 'requirement'

/** What a pack is about, and the days it covers. */
export interface EvidenceRequest {
  scope: EvidenceScope
  id: string
  from: string
  to: string
}

export interface EvidenceFile {
  document: StoredDocument
  /** The record it is on: "Fire drill, Quarter 4, 2026: House I, Night shift". */
  about: string
}

/** A pack that was made. It is removed after 24 hours. */
export interface EvidenceExport {
  id: string
  fileCount: number
  expiresAt: string
}

// Training sessions (M2c). Recording one marks nobody's item done.

export type TrainingDelivery = 'in_person' | 'online' | 'hands_on'

export interface TrainingSummary {
  id: string
  /** The exact name, as the certificate has it. */
  name: string
  heldOn: string
  hours: number
  /** What it covered, on one short line. */
  content: string
  delivery: TrainingDelivery
  participantCount: number
}

export interface Training extends Omit<TrainingSummary, 'participantCount'> {
  /** Who completed it. */
  participants: StaffName[]
  documents: StoredDocument[]
}

export interface NewTraining extends Omit<TrainingSummary, 'id' | 'participantCount'> {
  participantIds: string[]
}

// Reviews of a staff file (M2c). Employees' medical papers are never one of the lines.

/** Who brings a missing paper, and by when. */
export interface FollowUp {
  owner: StaffName
  dueOn: string
  closedOn: string | null
}

export interface FileReviewLine {
  documentType: Named
  onFile: boolean
  followUp: FollowUp | null
}

export interface FileReviewSummary {
  id: string
  staffMember: StaffName
  reviewedOn: string
  reviewedBy: Author
  missingCount: number
  /** Missing papers nobody closed yet, and the first day one of them is due. */
  openCount: number
  nextDueOn: string | null
}

export interface FileReview extends FileReviewSummary {
  lines: FileReviewLine[]
}

export interface NewFileReview {
  staffMemberId: string
  reviewedOn: string
  onFileTypeIds: string[]
}

/** `closedOn: null` opens it again. */
export type FollowUpChange = { ownerId: string; dueOn: string } | { closedOn: string | null }

// Licenses and permits of a house, and whether it is open (M2c). Administrators change them.

export interface LicenseSummary {
  id: string
  name: string
  effectiveOn: string | null
  expiresOn: string
  /** The renewal starts so many days before it ends. */
  startDaysBefore: number
  startOn: string
  /** A newer one of the same name is recorded. */
  replaced: boolean
}

export interface License extends LicenseSummary {
  facility: Named
  recordedAt: string
  recordedBy: Author
  documents: StoredDocument[]
}

export type NewLicense = Omit<LicenseSummary, 'id' | 'startOn' | 'replaced'>

export type HouseStatus = 'open' | 'temporarily_closed' | 'closed'

export interface HouseStatusSummary {
  id: string
  status: HouseStatus
  reason: string | null
  startedOn: string
  expectedReopeningOn: string | null
}

export interface HouseStatusRecord extends HouseStatusSummary {
  facility: Named
  /** The notices to the state, and its answers. */
  documents: StoredDocument[]
}

export type NewHouseStatus = Omit<HouseStatusSummary, 'id'>

/** A location closed today, for good or for a while. */
export interface HouseClosure extends HouseStatusSummary {
  facility: Named
}

export interface HouseStatuses {
  /** Latest first. The first one that has started is where the house stands. */
  statuses: HouseStatusSummary[]
  /** Days in a row with nobody living there. null while someone does. */
  daysWithoutResident: number | null
}
