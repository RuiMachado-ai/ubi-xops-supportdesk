// Disponibiliza a sessão (token, perfil e nome) a toda a aplicação através de um Context do React.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { login, logout } from '@/api/auth.js'
import { ApiError } from '@/api/tickets.js'
import { clearSession, getSession, saveSession } from '@/lib/session.js'

const SessionContext = createContext(null)

// Contas de demonstração (criadas na base com backend/scripts/provision-user.js).
// Vêm do ficheiro .env local; as variáveis VITE_* ficam visíveis no browser,
// por isso só servem para demonstração, com contas descartáveis.
const DEMO_ACCOUNTS = {
  collaborator: {
    email: import.meta.env.VITE_DEMO_COLLABORATOR_EMAIL,
    password: import.meta.env.VITE_DEMO_COLLABORATOR_PASSWORD,
  },
  technician: {
    email: import.meta.env.VITE_DEMO_TECHNICIAN_EMAIL,
    password: import.meta.env.VITE_DEMO_TECHNICIAN_PASSWORD,
  },
}

// Envolve a aplicação: guarda a sessão em estado e dá signIn (entrar) e signOut (sair).
export function SessionProvider({ children }) {
  const [session, setSession] = useState(getSession)

  // Entra com a conta de demonstração do perfil escolhido. Lança ApiError se falhar.
  const signIn = useCallback(async (role) => {
    const account = DEMO_ACCOUNTS[role]
    if (!account?.email || !account?.password) throw new ApiError(0, 'Demo credentials missing')
    const result = await login(account.email, account.password)
    const saved = saveSession({ token: result.token, role: result.user?.role, name: result.user?.displayName })
    if (!saved) throw new ApiError(0, 'Invalid session')
    setSession(saved)
  }, [])

  const signOut = useCallback(() => {
    const current = getSession()
    if (current) logout(current.token)
    clearSession()
    setSession(null)
  }, [])

  const value = useMemo(() => ({ session, signIn, signOut }), [session, signIn, signOut])
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

// Para as páginas lerem a sessão: const { session, signIn, signOut } = useSession().
export function useSession() {
  const value = useContext(SessionContext)
  if (!value) throw new Error('useSession must be used inside SessionProvider')
  return value
}

// Se a API responde 401, o token deixou de ser aceite: termina a sessão
// (o AppLayout leva então a pessoa para /login).
export function useSignOutOnUnauthorized(error) {
  const { signOut } = useSession()
  useEffect(() => {
    if (error?.status === 401) signOut()
  }, [error, signOut])
}
