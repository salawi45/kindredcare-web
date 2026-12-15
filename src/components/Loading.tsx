export function Loading({ children = 'Loading…' }: { children?: string }) {
  return (
    <p role="status" className="text-muted-foreground">
      {children}
    </p>
  )
}
