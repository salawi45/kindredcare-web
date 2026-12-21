/**
 * What the API does not have yet (D-067). These show only in sample mode. When an endpoint
 * lands, take its line away and the feature shows in the normal app too.
 */
const PLANNED = [
  'rooms-and-beds',
  'contacts',
  'notes',
  'files',
  'due',
  // Warnings, probation and the final note of a staff member.
  'warnings',
  'schedule',
  'compliance',
  'home',
  // Drills, training sessions, file reviews, incidents, complaints and the inspector pack.
  'records',
  // Hospital stays and assessments of a resident.
  'care',
  // Licenses of a location, and whether it is open.
  'licenses',
] as const

export type PlannedFeature = (typeof PLANNED)[number]

/** Whether the app runs on invented data, with no API: `npm run demo`. */
export function inSampleMode(): boolean {
  return import.meta.env.MODE === 'demo'
}

/** Whether a feature may be on the screen. */
export function shows(feature: PlannedFeature | undefined): boolean {
  return feature === undefined || inSampleMode() || !PLANNED.includes(feature)
}
