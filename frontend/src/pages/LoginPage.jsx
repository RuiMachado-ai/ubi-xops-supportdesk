import { TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Navigate, useLocation } from 'react-router'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { useSession } from '@/hooks/useSession.jsx'
import { ROLE_LABELS } from '@/lib/session.js'
import { cn } from '@/lib/utils'

// Cada opção diz o que a pessoa vem fazer; o nome do perfil é secundário (aparece à direita).
const CHOICES = [
  { role: 'collaborator', sentence: 'Preciso de ajuda com um equipamento, software, conta ou rede.' },
  { role: 'technician', sentence: 'Atendo e respondo aos pedidos de suporte.' },
]

// Nome da conta de demonstração de cada perfil, mostrado no cartão.
const DEMO_NAMES = { collaborator: 'Colaborador Demo', technician: 'Tecnico Demo' }

// Cor da faixa do cartão por perfil. Antes de escolher fica em ardósia.
const BAND = { collaborator: '#1F5FBF', technician: '#0E7C66', none: '#5B6B7B' }

const ARCHIVO = "'Archivo', sans-serif"

// Mensagem para cada falha de entrada.
function loginMessage(error) {
  if (error?.message === 'Demo credentials missing') return 'Faltam as credenciais de demonstração no ficheiro .env do frontend.'
  if (error?.status === 401) return 'A conta de demonstração foi recusada. Confirme o email e a password no .env.'
  if (error?.status === 429) return 'Demasiadas tentativas. Aguarde alguns minutos.'
  if (error?.status === 0) return 'Não foi possível contactar a API.'
  return 'Serviço indisponível, tente mais tarde.'
}

// O cartão de identificação: perfil na faixa e nome da conta de demonstração.
function Badge({ role }) {
  const band = BAND[role] ?? BAND.none
  return (
    <div aria-hidden="true" className="mx-auto w-72 select-none overflow-hidden rounded-2xl bg-white shadow-[0_24px_36px_-16px_rgba(15,23,32,0.45)]">
      <div className="px-6 py-3 text-center text-sm font-semibold text-white transition-colors duration-300 ease-out" style={{ background: band }}>
        {ROLE_LABELS[role] ?? 'Escolha um perfil'}
      </div>
      <div className="px-6 pt-6 pb-8">
        <p className="text-sm font-medium text-[#5B6B7B]">SupportDesk</p>
        <p className="mt-5 min-h-16 text-3xl leading-tight font-extrabold break-words text-[#0F1720]" style={{ fontFamily: ARCHIVO }}>
          {DEMO_NAMES[role] ?? <span className="text-[#5B6B7B]">Conta de demonstração</span>}
        </p>
      </div>
      <div className="bg-[#F5C518] px-6 py-4 text-[#0F1720]">
        <p className="font-bold">Conta de demonstração</p>
        <p className="text-sm">Sem dados reais.</p>
      </div>
    </div>
  )
}

// Ecrã de entrada: escolhe-se o perfil e entra-se com a conta de demonstração desse perfil.
export default function LoginPage() {
  const { session, signIn } = useSession()
  const location = useLocation()
  const [role, setRole] = useState('')
  const [roleError, setRoleError] = useState('')
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Já tem sessão? Vai para a página que queria abrir (ou para a lista).
  if (session) return <Navigate to={location.state?.from ?? '/tickets'} replace />

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting) return
    setFormError('')
    if (!role) {
      setRoleError('Escolha um perfil.')
      document.getElementById('role-collaborator')?.focus()
      return
    }
    setRoleError('')
    setSubmitting(true)
    try {
      await signIn(role)
    } catch (error) {
      setFormError(loginMessage(error))
      setSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#E6EBF1] text-[#0F1720]">
      <div className="mx-auto grid max-w-6xl items-start gap-12 px-4 py-8 sm:px-8 lg:grid-cols-[minmax(0,34rem)_1fr] lg:gap-20 lg:py-14">
        <div className="max-w-xl lg:max-w-none">
          <p className="text-2xl font-bold" style={{ fontFamily: ARCHIVO }}>SupportDesk</p>
          <h1 className="mt-10 text-3xl font-bold sm:text-4xl" style={{ fontFamily: ARCHIVO }}>Quem está a entrar?</h1>

          <div id="login-warning" role="note" className="mt-6 flex gap-4 rounded-xl bg-[#F5C518] p-5 sm:p-6">
            <TriangleAlert className="mt-1 size-7 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-2xl leading-tight font-extrabold sm:text-3xl" style={{ fontFamily: ARCHIVO }}>Modo de demonstração.</p>
              <p className="mt-2 text-lg">Cada perfil entra com uma conta de demonstração.</p>
              <p className="mt-1 text-xl font-bold">Não use dados reais.</p>
            </div>
          </div>

          <form noValidate onSubmit={handleSubmit} className="mt-8 space-y-7">
            <div className="space-y-2">
              <RadioGroup value={role} onValueChange={setRole} aria-label="Perfil"
                aria-invalid={roleError ? true : undefined}
                aria-describedby={roleError ? 'role-error' : undefined}
                className="gap-3">
                {CHOICES.map(({ role: value, sentence }) => (
                  <Label
                    key={value}
                    htmlFor={`role-${value}`}
                    className={cn(
                      'flex cursor-pointer items-start gap-4 rounded-xl border-2 bg-white p-4 font-normal transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#0F1720] has-[:focus-visible]:ring-offset-2',
                      role === value ? 'border-[#0F1720]' : 'border-[#C5CFDA] hover:border-[#5B6B7B]',
                    )}
                  >
                    <RadioGroupItem id={`role-${value}`} value={value} className="mt-1 border-[#0F1720]" />
                    <span className="flex-1 text-lg leading-snug">{sentence}</span>
                    <span className="mt-1 text-sm font-medium text-[#3E4C5A]">{ROLE_LABELS[value]}</span>
                  </Label>
                ))}
              </RadioGroup>
              {roleError && <p id="role-error" className="text-sm text-destructive">{roleError}</p>}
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

        <div className="hidden lg:block">
          <Badge role={role} />
        </div>
      </div>
    </main>
  )
}
