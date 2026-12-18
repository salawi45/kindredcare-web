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
import { EditRoomPage } from '@/features/facilities/rooms/EditRoomPage'
import { NewRoomPage } from '@/features/facilities/rooms/NewRoomPage'
import { EditShiftPage } from '@/features/facilities/shifts/EditShiftPage'
import { NewShiftPage } from '@/features/facilities/shifts/NewShiftPage'
import { NewUserPage } from '@/features/users/NewUserPage'
import { UserPage } from '@/features/users/UserPage'
import { UsersPage } from '@/features/users/UsersPage'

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
              <Route
                path="/locations/:id/rooms/new"
                element={
                  <AdministratorsOnly>
                    <NewRoomPage />
                  </AdministratorsOnly>
                }
              />
              <Route
                path="/locations/:id/rooms/:roomId/edit"
                element={
                  <AdministratorsOnly>
                    <EditRoomPage />
                  </AdministratorsOnly>
                }
              />
              <Route
                path="/locations/:id/shifts/new"
                element={
                  <AdministratorsOnly>
                    <NewShiftPage />
                  </AdministratorsOnly>
                }
              />
              <Route
                path="/locations/:id/shifts/:shiftId/edit"
                element={
                  <AdministratorsOnly>
                    <EditShiftPage />
                  </AdministratorsOnly>
                }
              />
              <Route
                path="/users"
                element={
                  <AdministratorsOnly>
                    <UsersPage />
                  </AdministratorsOnly>
                }
              />
              <Route
                path="/users/new"
                element={
                  <AdministratorsOnly>
                    <NewUserPage />
                  </AdministratorsOnly>
                }
              />
              <Route
                path="/users/:id"
                element={
                  <AdministratorsOnly>
                    <UserPage />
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
