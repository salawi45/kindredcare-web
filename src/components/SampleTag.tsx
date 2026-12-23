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

/** In the margin of every sheet, so a sheet on its own says it too. */
const MARGIN = '@page { @bottom-center { content: "Sample data"; font: 600 10pt sans-serif } }'

/**
 * The same on paper, where the top bar is left out. The line is at the top of the first sheet,
 * for the browsers that print nothing in the margin.
 */
export function PrintedSampleTag() {
  if (!inSampleMode()) return null

  return (
    <>
      <style>{MARGIN}</style>
      <p className="hidden font-semibold print:block">Sample data</p>
    </>
  )
}
