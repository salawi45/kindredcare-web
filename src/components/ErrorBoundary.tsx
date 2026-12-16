import { Component, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'

/** Last resort for a defect in the app: a plain message instead of an empty page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children

    return (
      <main className="mx-auto max-w-lg space-y-6 p-6">
        <h1 className="text-[1.75rem]/tight font-semibold tracking-[-0.01em]">Something went wrong</h1>
        <p>Reload the page to continue.</p>
        <Button onClick={() => window.location.reload()}>Reload</Button>
      </main>
    )
  }
}
