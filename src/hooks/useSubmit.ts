import { useCallback, useEffect, useRef, useState } from 'react'

type Submit = <R>(
  send: () => Promise<R>,
  /** Return 'leaving' when the screen is about to go away, to keep the button working. */
  onAnswer: (result: R) => void | 'leaving',
) => Promise<void>

/**
 * Sends one thing at a time: a second press while the first is working does nothing. An
 * answer that arrives after the person left the screen is ignored.
 */
export function useSubmit(): [working: boolean, submit: Submit] {
  const [working, setWorking] = useState(false)
  // A ref, because a second press can come before the first one has rendered.
  const running = useRef(false)
  const mounted = useRef(false)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const submit = useCallback<Submit>(async (send, onAnswer) => {
    if (running.current) return
    running.current = true
    setWorking(true)

    const result = await send()
    if (!mounted.current || onAnswer(result) === 'leaving') return

    running.current = false
    setWorking(false)
  }, [])

  return [working, submit]
}
