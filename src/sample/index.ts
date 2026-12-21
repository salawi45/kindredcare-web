import type { User } from '@/api/users'
import { accountOf, accountRoutes, signIn } from '@/sample/routes/accounts'
import { careRoutes } from '@/sample/routes/care'
import { documentRoutes } from '@/sample/routes/documents'
import { drillRoutes } from '@/sample/routes/drills'
import { evidenceRoutes } from '@/sample/routes/evidence'
import { houseRoutes } from '@/sample/routes/houses'
import { incidentRoutes } from '@/sample/routes/incidents'
import { inspectionRoutes } from '@/sample/routes/inspections'
import { licenseRoutes } from '@/sample/routes/licenses'
import { obligationRoutes } from '@/sample/routes/obligations'
import { requirementRoutes } from '@/sample/routes/requirements'
import { residentRoutes } from '@/sample/routes/residents'
import { scheduleRoutes } from '@/sample/routes/schedule'
import { staffRoutes } from '@/sample/routes/staff'
import { trainingRoutes } from '@/sample/routes/trainings'
import { newStore } from '@/sample/seed'
import { compile, FileContent, match, Refusal, Reply } from '@/sample/server'

/**
 * The API of sample mode (D-067). It answers `/api/...` from memory, with invented people, so
 * the app runs with no API, no database and no network. Only `main.tsx` in demo mode and the
 * tests load this folder.
 */
export function createSampleApi() {
  const store = newStore()
  const routes = compile({
    ...accountRoutes(store),
    ...houseRoutes(store),
    ...staffRoutes(store),
    ...residentRoutes(store),
    ...documentRoutes(store),
    ...scheduleRoutes(store),
    ...obligationRoutes(store),
    ...requirementRoutes(store),
    ...inspectionRoutes(store),
    ...careRoutes(store),
    ...drillRoutes(store),
    ...incidentRoutes(store),
    ...trainingRoutes(store),
    ...licenseRoutes(store),
    ...evidenceRoutes(store),
  })
  // Signed in as an administrator at the start.
  let signedIn: User | null = store.users[0]

  function answer(method: string, address: string, body: Record<string, unknown>): Reply {
    const { pathname, searchParams } = new URL(address, 'http://sample.invalid')
    if (method === 'POST' && pathname === '/api/login') {
      signedIn = signIn(store, body)
      return new Reply(200, accountOf(signedIn))
    }
    if (signedIn === null || !signedIn.active) {
      return new Reply(401, { error: 'Authentication required.' })
    }
    if (method === 'POST' && pathname === '/api/logout') {
      signedIn = null
      return new Reply(204)
    }
    if (signedIn.mustChangePassword && !pathname.startsWith('/api/me')) {
      return new Reply(403, { error: 'Password change required.' })
    }
    const route = match(routes, method, pathname)
    if (!route) return new Reply(404, { error: 'Not found.' })

    const result = route.handler({
      account: signedIn,
      isAdministrator: signedIn.role === 'administrator',
      params: route.params,
      query: searchParams,
      body,
    })
    if (result instanceof Reply) return result

    return result === undefined ? new Reply(204) : new Reply(200, result)
  }

  return {
    store,
    fetch: async (address: string, init: RequestInit = {}): Promise<Response> => {
      const body = typeof init.body === 'string' ? JSON.parse(init.body) : {}
      try {
        return responseOf(answer(init.method ?? 'GET', address, body))
      } catch (error) {
        if (error instanceof Refusal) return responseOf(error.reply)
        // A defect of the sample is answered as the API answers its own.
        return responseOf(new Reply(500, { error: 'Internal server error.' }))
      }
    },
  }
}

function responseOf({ status, body }: Reply): Response {
  if (body === undefined) return new Response(null, { status })
  if (body instanceof FileContent) {
    return new Response(body.text, { status, headers: { 'Content-Type': body.type } })
  }

  // Written out as text, so nothing on a screen can change what the sample remembers.
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

/** Answers every `/api/...` request of the page. Everything else goes out as usual. */
export function startSampleApi(): void {
  const api = createSampleApi()
  const realFetch = window.fetch.bind(window)
  window.fetch = (input, init) =>
    typeof input === 'string' && input.startsWith('/api/')
      ? api.fetch(input, init)
      : realFetch(input, init)
}
