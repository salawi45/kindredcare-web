import { listFacilities } from '@/api/facilities'
import { getResident } from '@/api/residents'
import { together, useLoad } from '@/hooks/useLoad'

/** A resident and the houses, whose time zone says what day it is there. */
export function useResident(id: string) {
  return together(useLoad(getResident(id)), useLoad(listFacilities()))
}
