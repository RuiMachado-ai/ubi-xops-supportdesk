import { TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Navigate, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { useSession } from '@/hooks/useSession.jsx'
import { NAME_MAX, ROLE_LABELS } from '@/lib/session.js'
import { cn } from '@/lib/utils'

// Cada opção diz o que a pessoa vem fazer; o nome do perfil é secundário (aparece à direita).
const CHOICES = [
  { role: 'employee', sentence: 'Preciso de ajuda com um equipamento, software, conta ou rede.' },
  { role: 'technician', sentence: 'Atendo e respondo aos pedidos de suporte.' },
]

// Cor da faixa do cartão por perfil: a cor carrega o perfil. Antes de escolher fica em ardósia.
const BAND = { employee: '#1F5FBF', technician: '#0E7C66', none: '#5B6B7B' }

// Tipo dos títulos e do nome: uma família com eixo de largura (wdth).
const ARCHIVO = "'Archivo', sans-serif"

// Largura do tipo do nome (eixo wdth da Archivo): estreita de forma contínua à medida que o nome
// cresce, dos 100% (até 10 letras) aos 62%, para o nome ocupar menos espaço sem saltos.
function nameStretch(name) {
  const length = name.trim().length
  return Math.max(62, Math.min(100, 100 - 2.4 * (length - 10)))
}

// Tamanho do tipo do nome: desce por degraus nos nomes muito compridos, para caberem em poucas linhas.
function nameSize(name) {
  const length = name.trim().length
  if (length <= 20) return '2.25rem'
  if (length <= 40) return '1.75rem'
  return '1.375rem'
}

// Valida o ecrã de entrada: escolher um perfil e indicar um nome (1 a 80 letras).
// Devolve só os campos com erro.
function validate(role, name) {
  const errors = {}
  if (!role) errors.role = 'Escolha um perfil.'
  const length = name.trim().length
  if (length === 0) errors.name = 'Indique o seu nome.'
  else if (length > NAME_MAX) errors.name = `Use no máximo ${NAME_MAX} caracteres.`
  return errors
}

// O nome no cartão, com o tipo a ajustar-se ao comprimento. Sem nome mostra o texto de exemplo.
function PrintedName({ name, className }) {
  return (
    <p
      className={cn('badge-name break-words text-[#0F1720]', className)}
      style={{ fontFamily: ARCHIVO, fontStretch: `${nameStretch(name)}%`, fontSize: nameSize(name) }}
    >
      {name.trim() || <span className="text-[#5B6B7B]">O seu nome</span>}
    </p>
  )
}

// O cartão que se imprime ao vivo, pendurado de um cordão que nasce no topo da página: perfil na faixa,
// nome em grande e, impresso em baixo, o limite do produto. O cordão e o cartão balançam juntos.
// É só uma pré-visualização, por isso fica escondido dos leitores de ecrã (o aviso está no texto).
function Badge({ role, name }) {
  const band = BAND[role] ?? BAND.none
  return (
    <div aria-hidden="true" className="badge-swing relative mx-auto -mt-14 w-72 select-none">
      <div className="relative z-10 mx-auto h-36 w-7 transition-colors duration-300 ease-out" style={{ background: band }} />
      <div className="-mt-9 overflow-hidden rounded-2xl bg-white shadow-[0_24px_36px_-16px_rgba(15,23,32,0.45)]">
        <div className="mx-auto mt-4 h-2.5 w-16 rounded-full bg-[#E6EBF1]" />
        <div className="mt-6 px-6 py-3 text-center text-sm font-semibold text-white transition-colors duration-300 ease-out" style={{ background: band }}>
          {ROLE_LABELS[role] ?? 'Escolha um perfil'}
        </div>
        <div className="px-6 pt-6 pb-8">
          <p className="text-sm font-medium text-[#5B6B7B]">SupportDesk</p>
          <PrintedName name={name} className="mt-5 min-h-28 leading-[1.05] font-extrabold" />
        </div>
        <div className="bg-[#F5C518] px-6 py-4 text-[#0F1720]">
          <p className="font-bold">Identidade não verificada</p>
          <p className="text-sm">Nome declarado por si, sem confirmação.</p>
        </div>
      </div>
    </div>
  )
}

// A mesma ideia em ecrãs estreitos: uma tira com a faixa do perfil, o nome e a faixa amarela.
function BadgeStrip({ role, name }) {
  const band = BAND[role] ?? BAND.none
  return (
    <div aria-hidden="true" className="mt-6 overflow-hidden rounded-xl bg-white shadow-[0_14px_24px_-14px_rgba(15,23,32,0.4)] select-none lg:hidden">
      <div className="px-4 py-2 text-sm font-semibold text-white transition-colors duration-300 ease-out" style={{ background: band }}>
        {ROLE_LABELS[role] ?? 'Escolha um perfil'}
      </div>
      <PrintedName name={name} className="min-h-16 px-4 py-3 leading-tight font-extrabold" />
      <div className="bg-[#F5C518] px-4 py-2 text-sm text-[#0F1720]">
        <span className="font-bold">Identidade não verificada.</span> Nome declarado por si.
      </div>
    </div>
  )
}

// Ecrã de entrada: escolhe-se o perfil e escreve-se o nome, e o cartão imprime-se ao vivo.
// NÃO há password: a identidade é só declarada, e o aviso vem antes do formulário.
export default function LoginPage() {
  const { session, signIn } = useSession()
  const location = useLocation()
  const [role, setRole] = useState('')
  const [name, setName] = useState('')
  const [errors, setErrors] = useState({})

  // Já tem sessão? Vai para a página que queria abrir (ou para a lista).
  if (session) return <Navigate to={location.state?.from ?? '/tickets'} replace />

  // Ao entrar: valida; se houver erro, foca o primeiro campo errado;
  // senão guarda a sessão (o redirecionamento acima faz o resto).
  function handleSubmit(event) {
    event.preventDefault()
    const found = validate(role, name)
    setErrors(found)
    if (found.role) return document.getElementById('role-employee')?.focus()
    if (found.name) return document.getElementById('name')?.focus()
    signIn(role, name)
  }

  return (
    <main className="min-h-screen bg-[#E6EBF1] text-[#0F1720]">
      <div className="mx-auto grid max-w-6xl items-start gap-12 px-4 py-8 sm:px-8 lg:grid-cols-[minmax(0,34rem)_1fr] lg:gap-20 lg:py-14">
        <div className="max-w-xl lg:max-w-none">
          <p className="text-2xl font-bold" style={{ fontFamily: ARCHIVO }}>SupportDesk</p>
          <h1 className="mt-10 text-3xl font-bold sm:text-4xl" style={{ fontFamily: ARCHIVO }}>Quem está a entrar?</h1>

          {/* O aviso vem primeiro, a amarelo e em letra grande, com os dois limites: sem password e sem dados reais */}
          <div id="login-warning" role="note" className="mt-6 flex gap-4 rounded-xl bg-[#F5C518] p-5 sm:p-6">
            <TriangleAlert className="mt-1 size-7 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-3xl leading-tight font-extrabold sm:text-4xl" style={{ fontFamily: ARCHIVO }}>Aqui não há password.</p>
              <p className="mt-2 text-lg">Qualquer pessoa pode escolher qualquer nome.</p>
              <p className="mt-1 text-xl font-bold">Não use dados reais.</p>
            </div>
          </div>

          {/* Em ecrãs estreitos o cartão vem em tira, por cima do formulário */}
          <BadgeStrip role={role} name={name} />

          <form noValidate onSubmit={handleSubmit} className="mt-8 space-y-7">
            <div className="space-y-2">
              <RadioGroup value={role} onValueChange={setRole} aria-label="Perfil"
                aria-invalid={errors.role ? true : undefined}
                aria-describedby={errors.role ? 'role-error' : undefined}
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
              {errors.role && <p id="role-error" className="text-sm text-destructive">{errors.role}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="name" className="text-base">O seu nome</Label>
              <Input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)}
                aria-invalid={errors.name ? true : undefined}
                aria-describedby={errors.name ? 'name-error' : 'name-hint'}
                className="h-12 rounded-xl border-2 border-[#5B6B7B] bg-white px-4 text-lg shadow-none focus-visible:border-[#0F1720] focus-visible:ring-2 focus-visible:ring-[#0F1720]/40" />
              <p id="name-hint" className="text-sm text-[#3E4C5A]">É o nome que fica impresso no cartão e aparece nos pedidos.</p>
              {errors.name && <p id="name-error" className="text-sm text-destructive">{errors.name}</p>}
            </div>

            <Button type="submit" size="lg" aria-describedby="login-warning"
              className="h-12 w-full rounded-xl bg-[#0F1720] text-base text-white hover:bg-[#25313F] sm:w-auto sm:px-10">
              Entrar
            </Button>
          </form>
        </div>

        {/* O cartão pendurado só aparece em ecrãs largos; abaixo disso vem a tira */}
        <div className="hidden lg:block">
          <Badge role={role} name={name} />
        </div>
      </div>
    </main>
  )
}
