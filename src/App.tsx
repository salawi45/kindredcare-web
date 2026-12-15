import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AppFrame } from '@/components/AppFrame'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { NotFoundPage } from '@/components/NotFoundPage'
import { ChangePasswordPage } from '@/features/authentication/ChangePasswordPage'
import { SessionGate } from '@/features/authentication/SessionGate'
import { LocationsPage } from '@/features/facilities/LocationsPage'

function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <SessionGate>
          <AppFrame>
            <Routes>
              <Route path="/" element={<Navigate to="/locations" replace />} />
              <Route path="/locations" element={<LocationsPage />} />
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
