import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import AppLayout, { EmployeeOnly } from '@/components/AppLayout.jsx'
import { Toaster } from '@/components/ui/sonner'
import { SessionProvider } from '@/hooks/useSession.jsx'
import LoginPage from '@/pages/LoginPage.jsx'
import NotFoundPage from '@/pages/NotFoundPage.jsx'
import NewTicketPage from '@/pages/NewTicketPage.jsx'
import TicketDetailPage from '@/pages/TicketDetailPage.jsx'
import TicketListPage from '@/pages/TicketListPage.jsx'

// Mapa de páginas: que endereço mostra que ecrã.
export function AppRoutes() {
  return (
    <Routes>
      {/* Única página pública */}
      <Route path="/login" element={<LoginPage />} />
      {/* Tudo o que está aqui dentro exige sessão (o AppLayout verifica) */}
      <Route element={<AppLayout />}>
        <Route path="/" element={<Navigate to="/tickets" replace />} />
        <Route path="/tickets" element={<TicketListPage />} />
        {/* Só colaboradores criam pedidos; o técnico volta à lista */}
        <Route path="/tickets/new" element={<EmployeeOnly><NewTicketPage /></EmployeeOnly>} />
        <Route path="/tickets/:id" element={<TicketDetailPage />} />
        {/* Qualquer outro endereço */}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}

// Raiz da aplicação: guarda a sessão (SessionProvider), liga o router
// e mostra as notificações (Toaster).
export default function App() {
  return (
    <SessionProvider>
      <BrowserRouter>
        <AppRoutes />
        <Toaster />
      </BrowserRouter>
    </SessionProvider>
  )
}
