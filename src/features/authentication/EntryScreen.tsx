import type { ReactNode } from 'react'
import { SampleTag } from '@/components/SampleTag'

/** The plain page around everything shown outside the app frame. */
export function EntryScreen({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto max-w-lg space-y-6 px-4 py-10 md:px-6 md:py-16">
      <div className="flex flex-wrap items-center gap-x-3">
        <p className="text-lg font-bold">KindredCare</p>
        <SampleTag />
      </div>
      {children}
    </main>
  )
}
