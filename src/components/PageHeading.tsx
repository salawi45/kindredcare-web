import { useEffect, useRef, type ReactNode } from 'react'

interface PageHeadingProps {
  /**
   * The browser tab's title. Browsers keep titles in their history, so it says what kind
   * of page this is and never whose: no names, no emails.
   */
  title: string
  /** The visible heading, when it differs from the title. */
  children?: ReactNode
}

/** The page's one h1. Takes the focus when the page opens. */
export function PageHeading({ title, children }: PageHeadingProps) {
  const ref = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    document.title = `${title} · KindredCare`
  }, [title])

  useEffect(() => {
    ref.current?.focus()
  }, [])

  return (
    <h1
      ref={ref}
      tabIndex={-1}
      className="scroll-mt-6 text-[1.75rem]/tight font-semibold tracking-[-0.01em] wrap-anywhere outline-none"
    >
      {children ?? title}
    </h1>
  )
}
