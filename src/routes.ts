import type { ComponentType } from 'react'
import { ChangePasswordPage } from '@/features/authentication/ChangePasswordPage'
import { CompliancePage } from '@/features/compliance/CompliancePage'
import { EntryPage } from '@/features/compliance/EntryPage'
import {
  EditInspectionPage,
  NewInspectionFilePage,
  NewInspectionPage,
} from '@/features/compliance/InspectionForms'
import { InspectionPage } from '@/features/compliance/InspectionPage'
import { InspectionsPage } from '@/features/compliance/InspectionsPage'
import { EditItemPage, NewItemPage } from '@/features/compliance/ItemForm'
import { ItemPage } from '@/features/compliance/ItemPage'
import { ItemsPage } from '@/features/compliance/ItemsPage'
import { NewEntryFilePage } from '@/features/compliance/NewEntryFilePage'
import { FilePage } from '@/features/documents/FilePage'
import { EditLocationPage } from '@/features/facilities/EditLocationPage'
import { LocationPage } from '@/features/facilities/LocationPage'
import { LocationsPage } from '@/features/facilities/LocationsPage'
import {
  HouseStatusPage,
  NewHouseStatusFilePage,
  NewHouseStatusPage,
} from '@/features/facilities/licenses/HouseStatusPages'
import {
  EditLicensePage,
  NewLicenseFilePage,
  NewLicensePage,
} from '@/features/facilities/licenses/LicenseForms'
import { LicensePage } from '@/features/facilities/licenses/LicensePage'
import { NewLocationPage } from '@/features/facilities/NewLocationPage'
import { EditRoomPage } from '@/features/facilities/rooms/EditRoomPage'
import { NewRoomPage } from '@/features/facilities/rooms/NewRoomPage'
import { EditShiftPage } from '@/features/facilities/shifts/EditShiftPage'
import { NewShiftPage } from '@/features/facilities/shifts/NewShiftPage'
import { HomePage } from '@/features/home/HomePage'
import {
  EditComplaintPage,
  NewComplaintFilePage,
  NewComplaintPage,
} from '@/features/records/ComplaintForms'
import { ComplaintPage } from '@/features/records/ComplaintPage'
import { ComplaintsPage } from '@/features/records/ComplaintsPage'
import { EditDrillPage, NewDrillFilePage, NewDrillPage } from '@/features/records/DrillForms'
import { DrillPage } from '@/features/records/DrillPage'
import { DrillsPage } from '@/features/records/DrillsPage'
import { FileReviewPage } from '@/features/records/FileReviewPage'
import { FileReviewsPage } from '@/features/records/FileReviewsPage'
import {
  EditIncidentPage,
  NewIncidentFilePage,
  NewIncidentPage,
} from '@/features/records/IncidentForms'
import { IncidentPage } from '@/features/records/IncidentPage'
import { IncidentsPage } from '@/features/records/IncidentsPage'
import { InspectorPackPage } from '@/features/records/InspectorPackPage'
import { NewFileReviewPage } from '@/features/records/NewFileReviewPage'
import { RecordsPage } from '@/features/records/RecordsPage'
import {
  EditTrainingPage,
  NewTrainingFilePage,
  NewTrainingPage,
} from '@/features/records/TrainingForms'
import { TrainingPage } from '@/features/records/TrainingPage'
import { TrainingsPage } from '@/features/records/TrainingsPage'
import {
  AssessmentPage,
  EditAssessmentPage,
  NewAssessmentFilePage,
  NewAssessmentPage,
} from '@/features/residents/AssessmentPages'
import { ChangeRoomPage } from '@/features/residents/ChangeRoomPage'
import { EditContactPage, NewContactPage } from '@/features/residents/ContactPages'
import { EditResidentPage } from '@/features/residents/EditResidentPage'
import {
  EditHospitalStayPage,
  NewHospitalStayPage,
} from '@/features/residents/HospitalStayPages'
import { HouseNotesPage } from '@/features/residents/HouseNotesPage'
import { NewNotePage } from '@/features/residents/NewNotePage'
import { NewResidentFilePage } from '@/features/residents/NewResidentFilePage'
import { NewResidentPage } from '@/features/residents/NewResidentPage'
import { ResidentPage } from '@/features/residents/ResidentPage'
import { ResidentsPage } from '@/features/residents/ResidentsPage'
import { RoomsAndBedsPage } from '@/features/residents/RoomsAndBedsPage'
import { EditStayPage, EndStayPage, NewStayPage } from '@/features/residents/StayPages'
import { AttendancePage } from '@/features/schedule/AttendancePage'
import { PrintWeekPage } from '@/features/schedule/PrintWeekPage'
import { SchedulePage } from '@/features/schedule/SchedulePage'
import { ShiftPage } from '@/features/schedule/ShiftPage'
import {
  EditHousePage,
  EditPositionPage,
  NewHousePage,
  NewPositionPage,
} from '@/features/staff/AssignmentPages'
import { EditCertificationPage, NewCertificationPage } from '@/features/staff/CertificationPages'
import { EditEducationPage, NewEducationPage } from '@/features/staff/EducationPages'
import { EditStaffPage } from '@/features/staff/EditStaffPage'
import { FinalNotePage } from '@/features/staff/FinalNotePage'
import {
  CertificationTypesPage,
  EditCertificationTypePage,
  EditPositionEntryPage,
  NewCertificationTypePage,
  NewPositionEntryPage,
  PositionsPage,
} from '@/features/staff/ListPages'
import { MakeInactivePage } from '@/features/staff/MakeInactivePage'
import { NewStaffFilePage } from '@/features/staff/NewStaffFilePage'
import { NewStaffPage } from '@/features/staff/NewStaffPage'
import { NewWarningPage } from '@/features/staff/NewWarningPage'
import { StaffLoginPage } from '@/features/staff/StaffLoginPage'
import { StaffPage } from '@/features/staff/StaffPage'
import { StaffMemberPage } from '@/features/staff/StaffMemberPage'
import { NewUserPage } from '@/features/users/NewUserPage'
import { UserPage } from '@/features/users/UserPage'
import { UsersPage } from '@/features/users/UsersPage'
import type { PlannedFeature } from '@/lib/features'

export interface AppRoute {
  path: string
  page: ComponentType
  /** Agents get the "No access" page instead. */
  administratorsOnly?: boolean
  /** What it belongs to, when the API doesn't have it yet: only in sample mode (D-067). */
  feature?: PlannedFeature
}

/** Every page of the app and its address. */
export const ROUTES: AppRoute[] = [
  { path: '/home', page: HomePage, feature: 'home' },

  { path: '/residents', page: ResidentsPage },
  { path: '/residents/new', page: NewResidentPage },
  { path: '/residents/rooms', page: RoomsAndBedsPage, feature: 'rooms-and-beds' },
  { path: '/residents/notes', page: HouseNotesPage, feature: 'notes' },
  { path: '/residents/:id', page: ResidentPage },
  { path: '/residents/:id/edit', page: EditResidentPage },
  { path: '/residents/:id/stays/new', page: NewStayPage },
  { path: '/residents/:id/stays/:stayId/edit', page: EditStayPage },
  { path: '/residents/:id/stays/:stayId/end', page: EndStayPage },
  { path: '/residents/:id/room', page: ChangeRoomPage, feature: 'rooms-and-beds' },
  { path: '/residents/:id/contacts/new', page: NewContactPage, feature: 'contacts' },
  { path: '/residents/:id/contacts/:contactId/edit', page: EditContactPage, feature: 'contacts' },
  { path: '/residents/:id/notes/new', page: NewNotePage, feature: 'notes' },
  { path: '/residents/:id/files/new', page: NewResidentFilePage, feature: 'files' },
  { path: '/residents/:id/hospital-stays/new', page: NewHospitalStayPage, feature: 'care' },
  {
    path: '/residents/:id/hospital-stays/:hospitalStayId/edit',
    page: EditHospitalStayPage,
    feature: 'care',
  },
  { path: '/residents/:id/assessments/new', page: NewAssessmentPage, feature: 'care' },
  { path: '/residents/:id/assessments/:assessmentId', page: AssessmentPage, feature: 'care' },
  {
    path: '/residents/:id/assessments/:assessmentId/edit',
    page: EditAssessmentPage,
    feature: 'care',
  },
  {
    path: '/residents/:id/assessments/:assessmentId/files/new',
    page: NewAssessmentFilePage,
    feature: 'care',
  },

  { path: '/schedule', page: SchedulePage, feature: 'schedule' },
  { path: '/schedule/print', page: PrintWeekPage, feature: 'schedule' },
  {
    path: '/schedule/attendance',
    page: AttendancePage,
    feature: 'schedule',
    administratorsOnly: true,
  },
  { path: '/schedule/:facilityId/:day/:shiftId', page: ShiftPage, feature: 'schedule' },

  { path: '/staff', page: StaffPage },
  { path: '/staff/new', page: NewStaffPage },
  { path: '/staff/positions', page: PositionsPage },
  { path: '/staff/positions/new', page: NewPositionEntryPage },
  { path: '/staff/positions/:entryId/edit', page: EditPositionEntryPage },
  { path: '/staff/certification-types', page: CertificationTypesPage },
  { path: '/staff/certification-types/new', page: NewCertificationTypePage },
  { path: '/staff/certification-types/:entryId/edit', page: EditCertificationTypePage },
  { path: '/staff/:id', page: StaffMemberPage },
  { path: '/staff/:id/edit', page: EditStaffPage },
  { path: '/staff/:id/inactive', page: MakeInactivePage },
  { path: '/staff/:id/login', page: StaffLoginPage, administratorsOnly: true },
  { path: '/staff/:id/houses/new', page: NewHousePage },
  { path: '/staff/:id/houses/:entryId/edit', page: EditHousePage },
  { path: '/staff/:id/positions/new', page: NewPositionPage },
  { path: '/staff/:id/positions/:entryId/edit', page: EditPositionPage },
  { path: '/staff/:id/certifications/new', page: NewCertificationPage },
  { path: '/staff/:id/certifications/:entryId/edit', page: EditCertificationPage },
  { path: '/staff/:id/education/new', page: NewEducationPage },
  { path: '/staff/:id/education/:entryId/edit', page: EditEducationPage },
  { path: '/staff/:id/files/new', page: NewStaffFilePage, feature: 'files' },
  {
    path: '/staff/:id/warnings/new',
    page: NewWarningPage,
    feature: 'warnings',
    administratorsOnly: true,
  },
  {
    path: '/staff/:id/final-note',
    page: FinalNotePage,
    feature: 'warnings',
    administratorsOnly: true,
  },

  { path: '/compliance', page: CompliancePage, feature: 'compliance' },
  { path: '/compliance/entries/:id', page: EntryPage, feature: 'compliance' },
  { path: '/compliance/entries/:id/files/new', page: NewEntryFilePage, feature: 'compliance' },
  { path: '/compliance/items', page: ItemsPage, feature: 'compliance' },
  { path: '/compliance/items/new', page: NewItemPage, feature: 'compliance' },
  { path: '/compliance/items/:id', page: ItemPage, feature: 'compliance' },
  { path: '/compliance/items/:id/edit', page: EditItemPage, feature: 'compliance' },
  { path: '/compliance/inspections', page: InspectionsPage, feature: 'compliance' },
  { path: '/compliance/inspections/new', page: NewInspectionPage, feature: 'compliance' },
  { path: '/compliance/inspections/:id', page: InspectionPage, feature: 'compliance' },
  { path: '/compliance/inspections/:id/edit', page: EditInspectionPage, feature: 'compliance' },
  {
    path: '/compliance/inspections/:id/files/new',
    page: NewInspectionFilePage,
    feature: 'compliance',
  },

  { path: '/records', page: RecordsPage, feature: 'records' },
  { path: '/records/drills', page: DrillsPage, feature: 'records' },
  { path: '/records/drills/new', page: NewDrillPage, feature: 'records' },
  { path: '/records/drills/:id', page: DrillPage, feature: 'records' },
  { path: '/records/drills/:id/edit', page: EditDrillPage, feature: 'records' },
  { path: '/records/drills/:id/files/new', page: NewDrillFilePage, feature: 'records' },
  { path: '/records/trainings', page: TrainingsPage, feature: 'records' },
  { path: '/records/trainings/new', page: NewTrainingPage, feature: 'records' },
  { path: '/records/trainings/:id', page: TrainingPage, feature: 'records' },
  { path: '/records/trainings/:id/edit', page: EditTrainingPage, feature: 'records' },
  { path: '/records/trainings/:id/files/new', page: NewTrainingFilePage, feature: 'records' },
  { path: '/records/file-reviews', page: FileReviewsPage, feature: 'records' },
  { path: '/records/file-reviews/new', page: NewFileReviewPage, feature: 'records' },
  { path: '/records/file-reviews/:id', page: FileReviewPage, feature: 'records' },
  { path: '/records/incidents', page: IncidentsPage, feature: 'records' },
  { path: '/records/incidents/new', page: NewIncidentPage, feature: 'records' },
  { path: '/records/incidents/:id', page: IncidentPage, feature: 'records' },
  { path: '/records/incidents/:id/edit', page: EditIncidentPage, feature: 'records' },
  { path: '/records/incidents/:id/files/new', page: NewIncidentFilePage, feature: 'records' },
  { path: '/records/complaints', page: ComplaintsPage, feature: 'records' },
  { path: '/records/complaints/new', page: NewComplaintPage, feature: 'records' },
  { path: '/records/complaints/:id', page: ComplaintPage, feature: 'records' },
  { path: '/records/complaints/:id/edit', page: EditComplaintPage, feature: 'records' },
  { path: '/records/complaints/:id/files/new', page: NewComplaintFilePage, feature: 'records' },
  {
    path: '/records/inspector-pack',
    page: InspectorPackPage,
    feature: 'records',
    administratorsOnly: true,
  },

  { path: '/files/:id', page: FilePage, feature: 'files' },

  { path: '/locations', page: LocationsPage },
  { path: '/locations/new', page: NewLocationPage, administratorsOnly: true },
  { path: '/locations/:id', page: LocationPage },
  { path: '/locations/:id/edit', page: EditLocationPage, administratorsOnly: true },
  { path: '/locations/:id/rooms/new', page: NewRoomPage, administratorsOnly: true },
  { path: '/locations/:id/rooms/:roomId/edit', page: EditRoomPage, administratorsOnly: true },
  { path: '/locations/:id/shifts/new', page: NewShiftPage, administratorsOnly: true },
  { path: '/locations/:id/shifts/:shiftId/edit', page: EditShiftPage, administratorsOnly: true },
  {
    path: '/locations/:id/licenses/new',
    page: NewLicensePage,
    feature: 'licenses',
    administratorsOnly: true,
  },
  { path: '/locations/:id/licenses/:licenseId', page: LicensePage, feature: 'licenses' },
  {
    path: '/locations/:id/licenses/:licenseId/edit',
    page: EditLicensePage,
    feature: 'licenses',
    administratorsOnly: true,
  },
  {
    path: '/locations/:id/licenses/:licenseId/files/new',
    page: NewLicenseFilePage,
    feature: 'licenses',
    administratorsOnly: true,
  },
  {
    path: '/locations/:id/status/new',
    page: NewHouseStatusPage,
    feature: 'licenses',
    administratorsOnly: true,
  },
  { path: '/locations/:id/status/:statusId', page: HouseStatusPage, feature: 'licenses' },
  {
    path: '/locations/:id/status/:statusId/files/new',
    page: NewHouseStatusFilePage,
    feature: 'licenses',
    administratorsOnly: true,
  },

  { path: '/users', page: UsersPage, administratorsOnly: true },
  { path: '/users/new', page: NewUserPage, administratorsOnly: true },
  { path: '/users/:id', page: UserPage, administratorsOnly: true },

  { path: '/change-password', page: ChangePasswordPage },
]
