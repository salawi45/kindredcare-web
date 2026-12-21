import { inSampleMode } from '@/lib/features'

/** Says that nothing on the screen is real. In sample mode only, and always in view. */
export function SampleTag() {
  if (!inSampleMode()) return null

  return (
    <p className="rounded-lg border border-input px-2 text-[0.85rem]/6 font-semibold whitespace-nowrap">
      Sample data
    </p>
  )
}
