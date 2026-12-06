import { Route, Routes } from 'react-router'
import { BookingFlowLayout } from './components/BookingFlowLayout'
import { Layout } from './components/Layout'
import { AdminPage } from './pages/AdminPage'
import { BookingConfirmPage } from './pages/BookingConfirmPage'
import { BookingPage } from './pages/BookingPage'
import { BookingSuccessPage } from './pages/BookingSuccessPage'
import { HomePage } from './pages/HomePage'
import { NotFoundPage } from './pages/NotFoundPage'
import { ROUTES } from './routes'

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path={ROUTES.booking} element={<BookingFlowLayout />}>
          <Route index element={<BookingPage />} />
          <Route path="confirm" element={<BookingConfirmPage />} />
          <Route path="success" element={<BookingSuccessPage />} />
        </Route>
        <Route path={ROUTES.admin} element={<AdminPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
