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
  usedFor: 'staff' | 'resident' | 'facility'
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
  /** Follows the expiry date of a certification on the staff record. */
  | { type: 'until_expiry'; certificationTypeId: string }
  /** The same day every year. */
  | { type: 'yearly'; month: number; day: number }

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
