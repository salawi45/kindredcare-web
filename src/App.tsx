import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AdministratorsOnly } from '@/components/AdministratorsOnly'
import { AppFrame } from '@/components/AppFrame'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { NotFoundPage } from '@/components/NotFoundPage'
import { SessionGate } from '@/features/authentication/SessionGate'
import { shows } from '@/lib/features'
import { ROUTES } from '@/routes'

function App() {
  const routes = ROUTES.filter(({ feature }) => shows(feature))
  const startsOnHome = routes.some(({ path }) => path === '/home')

  return (
    <ErrorBoundary>
      <BrowserRouter>
        <SessionGate>
          <AppFrame>
            <Routes>
              <Route
                path="/"
                element={<Navigate to={startsOnHome ? '/home' : '/residents'} replace />}
              />
              {routes.map(({ path, page: Page, administratorsOnly }) => (
                <Route
                  key={path}
                  path={path}
                  element={
                    administratorsOnly ? (
                      <AdministratorsOnly>
                        <Page />
                      </AdministratorsOnly>
                    ) : (
                      <Page />
                    )
                  }
                />
              ))}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </AppFrame>
        </SessionGate>
      </BrowserRouter>
    </ErrorBoundary>
  )
}

export default App
