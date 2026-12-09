import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { useSession } from '@/hooks/useSession.jsx'

// Como o perfil aparece no cabeçalho, ex.: Colaborador Demo, colaborador.
const ROLE_IN_SENTENCE = { collaborator: 'colaborador', technician: 'técnico de suporte' }

// Estrutura comum de todas as páginas (cabeçalho + conteúdo).
// Sem sessão, envia para /login e lembra a página pedida para voltar lá depois.
export default function AppLayout() {
  const { session, signOut } = useSession()
  const location = useLocation()
  const navigate = useNavigate()

  if (!session) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }

  // Sair: revoga o token, limpa a sessão e volta ao ecrã de entrada.
  const handleSignOut = () => {
    signOut()
    navigate('/login', { replace: true })
  }

  return (
    <>
      <header className="border-b">
        <div className="flex items-center justify-between gap-4 px-6 py-4">
          <Link to="/tickets" className="font-semibold">SupportDesk</Link>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-muted-foreground">{session.name}, {ROLE_IN_SENTENCE[session.role]}</span>
            <Button variant="outline" size="sm" onClick={handleSignOut}>Sair</Button>
          </div>
        </div>
      </header>
      <main className="px-6 py-8">
        {/* Aqui entra a página escolhida pela rota */}
        <Outlet />
      </main>
    </>
  )
}

// Protege páginas só para colaboradores (ex.: criar pedido): os técnicos são enviados para a lista.
export function EmployeeOnly({ children }) {
  const { session } = useSession()
  return session?.role === 'collaborator' ? children : <Navigate to="/tickets" replace />
}
