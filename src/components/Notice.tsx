import type { ReactNode } from 'react'

/** Something to know. Read out politely by screen readers. */
export function Notice({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="rounded-lg border border-input bg-muted px-5 py-4">
      {children}
    </div>
  )
}

/** Something that went wrong. Read out at once by screen readers. */
export function ErrorNotice({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="rounded-lg border border-destructive bg-card px-5 py-4 text-destructive"
    >
      {children}
    </div>
  )
}

/** Errors about a whole form, shown above it. useFormErrors moves the focus here. */
export function FormErrors({ messages }: { messages: string[] }) {
  if (messages.length === 0) return null

  return (
    <ErrorNotice>
      <div tabIndex={-1} data-form-errors className="outline-none">
        {messages.map((message) => (
          <p key={message}>{message}</p>
        ))}
      </div>
    </ErrorNotice>
  )
}
