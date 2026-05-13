import { BrowserRouter, Route, Routes } from 'react-router'
import { RequireAuth } from './auth/RequireAuth'
import { Layout } from './components/Layout'
import { HomePage } from './pages/HomePage'
import { LoginPage } from './pages/LoginPage'
import { UsersPage } from './pages/UsersPage'
import { MaintenancePage } from './pages/MaintenancePage'
import { VehicleFormPage } from './pages/VehicleFormPage'
import { VehicleMaintenancePage } from './pages/VehicleMaintenancePage'
import { VehiclesPage } from './pages/VehiclesPage'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          element={
            <RequireAuth>
              <Layout />
            </RequireAuth>
          }
        >
          <Route index element={<HomePage />} />
          <Route path="vehiculos" element={<VehiclesPage />} />
          <Route path="vehiculos/nuevo" element={<VehicleFormPage />} />
          <Route path="vehiculos/:id/editar" element={<VehicleFormPage />} />
          <Route path="vehiculos/:id/mantenimiento" element={<VehicleMaintenancePage />} />
          <Route path="mantenimiento" element={<MaintenancePage />} />
          <Route path="usuarios" element={<UsersPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
