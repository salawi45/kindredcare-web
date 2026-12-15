import type { ReactNode } from 'react'

/** The plain page around everything shown outside the app frame. */
export function EntryScreen({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto max-w-lg space-y-6 px-4 py-10 md:px-6 md:py-16">
      <p className="text-xl font-semibold">KindredCare</p>
      {children}
    </main>
  )
}
