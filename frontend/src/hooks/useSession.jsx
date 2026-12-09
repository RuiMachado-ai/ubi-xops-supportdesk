// Disponibiliza a sessão (perfil + nome) a toda a aplicação através de um Context do React.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { clearSession, getSession, saveSession } from '@/lib/session.js'

const SessionContext = createContext(null)

// Envolve a aplicação: guarda a sessão em estado e dá signIn (entrar) e signOut (sair).
export function SessionProvider({ children }) {
  const [session, setSession] = useState(getSession)

  const signIn = useCallback((role, name) => setSession(saveSession({ role, name })), [])
  const signOut = useCallback(() => {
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

// Se a API responde 401, a identidade deixou de ser aceite: termina a sessão
// (o AppLayout leva então a pessoa para /login).
export function useSignOutOnUnauthorized(error) {
  const { signOut } = useSession()
  useEffect(() => {
    if (error?.status === 401) signOut()
  }, [error, signOut])
}
