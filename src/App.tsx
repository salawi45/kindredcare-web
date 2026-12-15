import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AdministratorsOnly } from '@/components/AdministratorsOnly'
import { AppFrame } from '@/components/AppFrame'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { NotFoundPage } from '@/components/NotFoundPage'
import { ChangePasswordPage } from '@/features/authentication/ChangePasswordPage'
import { SessionGate } from '@/features/authentication/SessionGate'
import { EditLocationPage } from '@/features/facilities/EditLocationPage'
import { LocationPage } from '@/features/facilities/LocationPage'
import { LocationsPage } from '@/features/facilities/LocationsPage'
import { NewLocationPage } from '@/features/facilities/NewLocationPage'

function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <SessionGate>
          <AppFrame>
            <Routes>
              <Route path="/" element={<Navigate to="/locations" replace />} />
              <Route path="/locations" element={<LocationsPage />} />
              <Route
                path="/locations/new"
                element={
                  <AdministratorsOnly>
                    <NewLocationPage />
                  </AdministratorsOnly>
                }
              />
              <Route path="/locations/:id" element={<LocationPage />} />
              <Route
                path="/locations/:id/edit"
                element={
                  <AdministratorsOnly>
                    <EditLocationPage />
                  </AdministratorsOnly>
                }
              />
              <Route path="/change-password" element={<ChangePasswordPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </AppFrame>
        </SessionGate>
      </BrowserRouter>
    </ErrorBoundary>
  )
}

export default App
