import { seedAssessments, seedHospitalStays } from '@/sample/seed/care'
import { seedHouses } from '@/sample/seed/houses'
import { seedInspections } from '@/sample/seed/inspections'
import { seedHouseStatuses, seedLicenses } from '@/sample/seed/licenses'
import { seedComplaints, seedDrills, seedIncidents } from '@/sample/seed/records'
import { seedRequirements } from '@/sample/seed/requirements'
import { seedResidents } from '@/sample/seed/residents'
import { seedSchedule } from '@/sample/seed/schedule'
import { seedStaff } from '@/sample/seed/staff'
import { seedFileReviews, seedTrainings } from '@/sample/seed/trainings'
import type { Store } from '@/sample/store'
import { today } from '@/sample/views'

/** Two houses, their residents and their staff, all invented, with dates counted from today. */
export function newStore(): Store {
  const store: Store = {
    users: [],
    facilities: [],
    rooms: [],
    shifts: [],
    positions: [],
    certificationTypes: [],
    staff: [],
    houseAssignments: [],
    positionAssignments: [],
    certifications: [],
    education: [],
    warnings: [],
    finalNotes: new Map(),
    residents: [],
    stays: [],
    roomAssignments: [],
    contacts: [],
    notes: [],
    documentTypes: [],
    documents: [],
    shiftAssignments: [],
    requirements: [],
    completions: [],
    pastEntries: [],
    entryNotes: [],
    inspections: [],
    proofs: new Map(),
    drills: [],
    incidents: [],
    complaints: [],
    hospitalStays: [],
    assessments: [],
    trainings: [],
    fileReviews: [],
    licenses: [],
    houseStatuses: [],
  }
  const now = today()
  seedHouses(store)
  seedStaff(store, now)
  seedResidents(store, now)
  seedSchedule(store, now)
  seedHospitalStays(store, now)
  seedRequirements(store, now)
  seedInspections(store, now)
  seedAssessments(store)
  seedDrills(store, now)
  seedIncidents(store)
  seedComplaints(store, now)
  seedTrainings(store, now)
  seedFileReviews(store, now)
  seedLicenses(store, now)
  seedHouseStatuses(store, now)

  return store
}
