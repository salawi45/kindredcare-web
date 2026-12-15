import { useCallback, useEffect, useEffectEvent, useRef } from 'react'

const CHANNEL = 'kindredcare-session'

/** All the other tabs are told: no email, id or role. Each one asks the API who it is. */
const SESSION_CHANGED = 'session-changed'

/**
 * Lets the tabs of one browser, which share one session cookie, notice each other's sign-in
 * and sign-out. `onSessionChanged` runs when another tab reports a change, never for a
 * report of this tab. Does nothing in a browser without BroadcastChannel.
 *
 * Returns the function that tells the others. Never call it from `onSessionChanged`: two
 * tabs would keep answering each other.
 */
export function useOtherTabs(onSessionChanged: () => void): () => void {
  const channel = useRef<BroadcastChannel | null>(null)
  const receive = useEffectEvent(onSessionChanged)

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const opened = new BroadcastChannel(CHANNEL)
    opened.onmessage = () => receive()
    channel.current = opened

    return () => {
      opened.close()
      channel.current = null
    }
  }, [])

  return useCallback(() => channel.current?.postMessage(SESSION_CHANGED), [])
}
