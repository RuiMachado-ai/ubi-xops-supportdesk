import { TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Navigate, useLocation } from 'react-router'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useSession } from '@/hooks/useSession.jsx'

const ARCHIVO = "'Archivo', sans-serif"

// Mensagem para cada falha de entrada.
function loginMessage(error) {
  if (error?.status === 401) return 'Email ou password incorretos.'
  if (error?.status === 400) return 'Indique o email e a password.'
  if (error?.status === 429) return 'Demasiadas tentativas. Aguarde alguns minutos.'
  if (error?.status === 0) return 'Não foi possível contactar a API.'
  return 'Serviço indisponível, tente mais tarde.'
}

// Ecrã de entrada: email e password da conta; o perfil (colaborador ou técnico) vem do backend.
export default function LoginPage() {
  const { session, signIn } = useSession()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldError, setFieldError] = useState('')
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Já tem sessão? Vai para a página que queria abrir (ou para a lista).
  if (session) return <Navigate to={location.state?.from ?? '/tickets'} replace />

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting) return
    setFormError('')
    if (!email.trim() || !password) {
      setFieldError('Indique o email e a password.')
      document.getElementById(email.trim() ? 'login-password' : 'login-email')?.focus()
      return
    }
    setFieldError('')
    setSubmitting(true)
    try {
      await signIn(email.trim(), password)
    } catch (error) {
      setFormError(loginMessage(error))
      setSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#E6EBF1] text-[#0F1720]">
      <div className="mx-auto max-w-xl px-4 py-8 sm:px-8 lg:py-14">
        <p className="text-2xl font-bold" style={{ fontFamily: ARCHIVO }}>SupportDesk</p>
        <h1 className="mt-10 text-3xl font-bold sm:text-4xl" style={{ fontFamily: ARCHIVO }}>Entrar na sua conta</h1>

        <div id="login-warning" role="note" className="mt-6 flex gap-4 rounded-xl bg-[#F5C518] p-5 sm:p-6">
          <TriangleAlert className="mt-1 size-7 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-2xl leading-tight font-extrabold sm:text-3xl" style={{ fontFamily: ARCHIVO }}>Modo de demonstração.</p>
            <p className="mt-2 text-lg">Use uma conta de demonstração.</p>
            <p className="mt-1 text-xl font-bold">Não use dados reais.</p>
          </div>
        </div>

        <form noValidate onSubmit={handleSubmit} className="mt-8 space-y-6">
          <div className="space-y-2">
            <Label htmlFor="login-email" className="text-base">Email</Label>
            <Input id="login-email" type="email" autoComplete="username" value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={fieldError && !email.trim() ? true : undefined}
              aria-describedby={fieldError ? 'login-field-error' : undefined}
              className="h-12 bg-white text-base" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="login-password" className="text-base">Password</Label>
            <Input id="login-password" type="password" autoComplete="current-password" value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={fieldError && !password ? true : undefined}
              aria-describedby={fieldError ? 'login-field-error' : undefined}
              className="h-12 bg-white text-base" />
            {fieldError && <p id="login-field-error" className="text-sm text-destructive">{fieldError}</p>}
          </div>

          {formError && (
            <Alert variant="destructive">
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}

          <Button type="submit" size="lg" disabled={submitting} aria-describedby="login-warning"
            className="h-12 w-full rounded-xl bg-[#0F1720] text-base text-white hover:bg-[#25313F] sm:w-auto sm:px-10">
            {submitting ? 'A entrar…' : 'Entrar'}
          </Button>
        </form>
      </div>
    </main>
  )
}
