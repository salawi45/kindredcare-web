import type { Occupancy, OccupancyBed, OccupancyRoom } from '@/api/planned'

export interface FreeBed {
  /** The room and the bed in one value, for a list to choose from. */
  value: string
  label: string
}

/** Nobody has it that day, and nobody has it promised for later. */
export function isFree({ resident, nextStartsOn }: OccupancyBed): boolean {
  return resident === null && nextStartsOn === null
}

export function bedLabel({ name, beds }: OccupancyRoom, bed: OccupancyBed): string {
  return beds.length > 1 ? `${name}, bed ${bed.bed}` : name
}

export function freeBeds({ rooms }: Occupancy): FreeBed[] {
  return rooms.flatMap((room) =>
    room.beds
      .filter(isFree)
      .map((bed) => ({ value: `${room.id} ${bed.bed}`, label: bedLabel(room, bed) })),
  )
}

/** The room and the bed behind a choice. */
export function bedOf(value: string): { roomId: string; bed: 1 | 2 } {
  const [roomId, bed] = value.split(' ')

  return { roomId, bed: bed === '2' ? 2 : 1 }
}

/** Where each resident sleeps: "Room 2, bed 1", by resident. */
export function bedsByResident(occupancies: Occupancy[]): Map<string, string> {
  const beds = new Map<string, string>()
  for (const { rooms } of occupancies) {
    for (const room of rooms) {
      for (const bed of room.beds) {
        if (bed.resident) beds.set(bed.resident.id, bedLabel(room, bed))
      }
    }
  }

  return beds
}
