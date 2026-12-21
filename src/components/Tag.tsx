import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

const TONES = {
  neutral: 'border-transparent bg-muted text-muted-foreground',
  /** Something to look at soon. */
  strong: 'border-input bg-card text-foreground',
  /** Something late, missing or taken away. */
  alert: 'border-destructive bg-card text-destructive',
  done: 'border-transparent bg-accent text-accent-foreground',
}

interface TagProps {
  tone?: keyof typeof TONES
  children: ReactNode
}

/** A short fact about a record, in words: "Inactive", "You". */
export function Tag({ tone = 'neutral', children }: TagProps) {
  return (
    <span
      className={cn(
        'inline-block rounded-lg border px-2.5 py-0.5 text-[0.9rem] font-semibold',
        TONES[tone],
      )}
    >
      {children}
    </span>
  )
}
