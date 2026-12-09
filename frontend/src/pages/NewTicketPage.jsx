import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { createTicket, userMessage } from '@/api/tickets.js'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useSignOutOnUnauthorized } from '@/hooks/useSession.jsx'
import { CATEGORY_EXAMPLES, CATEGORY_LABELS, PRIORITY_LABELS } from '@/lib/labels.js'
import { LIMITS, validateTicket } from '@/lib/validateTicket.js'

// Valores iniciais do formulário (tudo vazio).
const EMPTY = { title: '', category: '', affectedService: '', priority: '', description: '' }
// Ordem dos campos do formulário: se houver erros, o primeiro campo inválido recebe o foco
// (assim os leitores de ecrã anunciam o erro).
const FIELD_FOCUS_IDS = {
  title: 'title',
  category: 'category',
  affectedService: 'affectedService',
  priority: 'priority-low',
  description: 'description',
}

// Mensagem de erro por baixo de um campo (não mostra nada se não houver erro).
function FieldError({ id, message }) {
  if (!message) return null
  return <p id={id} className="text-sm text-destructive">{message}</p>
}

// Formulário de novo pedido (só colaboradores).
export default function NewTicketPage() {
  const navigate = useNavigate()
  const [values, setValues] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState(null)
  const [failure, setFailure] = useState(null)
  useSignOutOnUnauthorized(failure)

  // Atualiza um campo do formulário: set(title)(texto).
  const set = (field) => (value) => setValues((previous) => ({ ...previous, [field]: value }))
  // Liga o campo à sua mensagem de erro para os leitores de ecrã (aria-invalid / aria-describedby).
  const errorProps = (field) => (errors[field]
    ? { 'aria-invalid': true, 'aria-describedby': `${field}-error` }
    : {})

  // Ao enviar: 1) valida no cliente; 2) se estiver tudo bem, cria o pedido na API;
  // 3) vai para o detalhe do pedido novo.
  async function handleSubmit(event) {
    event.preventDefault()
    // Evita pedidos duplicados com cliques repetidos.
    if (submitting) return
    const found = validateTicket(values)
    setErrors(found)
    setSubmitError(null)
    const firstInvalid = Object.keys(FIELD_FOCUS_IDS).find((field) => found[field])
    if (firstInvalid) {
      document.getElementById(FIELD_FOCUS_IDS[firstInvalid])?.focus()
      return
    }

    setSubmitting(true)
    try {
      const ticket = await createTicket({
        title: values.title.trim(),
        category: values.category,
        affectedService: values.affectedService.trim(),
        priority: values.priority,
        description: values.description.trim(),
      })
      toast.success(`Pedido #${ticket.id} criado`)
      navigate(`/tickets/${ticket.id}`)
    } catch (error) {
      setFailure(error)
      setSubmitError(userMessage(error))
      setSubmitting(false)
    }
  }

  return (
    <section data-testid="new-ticket-page">
      <Link to="/tickets" className="rounded-sm text-sm text-gray-600 underline-offset-4 hover:text-blue-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">
        <span aria-hidden="true">← </span>Voltar à lista
      </Link>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight text-gray-900">Novo pedido de suporte</h1>
      <p className="mt-1 text-sm text-gray-600">Descreva o problema para a equipa de informática preparar o atendimento.</p>

      <form noValidate onSubmit={handleSubmit} className="mt-6 grid gap-x-8 gap-y-6 rounded-lg border border-gray-200 bg-white p-6 shadow-sm lg:grid-cols-2">
        <div className="space-y-2 lg:col-span-2">
          <Label htmlFor="title">Título</Label>
          <Input id="title" value={values.title} className="bg-white"
            onChange={(e) => set('title')(e.target.value)} {...errorProps('title')} />
          <FieldError id="title-error" message={errors.title} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="category">Categoria</Label>
          <Select value={values.category} onValueChange={set('category')}>
            <SelectTrigger id="category" className="w-full bg-white" {...errorProps('category')}>
              <SelectValue placeholder="Escolha a categoria" />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {values.category && (
            <p className="text-sm text-muted-foreground">{CATEGORY_EXAMPLES[values.category]}</p>
          )}
          <FieldError id="category-error" message={errors.category} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="affectedService">Equipamento ou serviço afetado</Label>
          <Input id="affectedService" value={values.affectedService} className="bg-white"
            onChange={(e) => set('affectedService')(e.target.value)} {...errorProps('affectedService')} />
          <FieldError id="affectedService-error" message={errors.affectedService} />
        </div>

        <fieldset className="space-y-2 lg:col-span-2">
          <legend className="text-sm font-medium">Prioridade</legend>
          <RadioGroup value={values.priority} onValueChange={set('priority')} className="flex gap-6"
            {...errorProps('priority')}>
            {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
              <div key={value} className="flex items-center gap-2">
                <RadioGroupItem id={`priority-${value}`} value={value} />
                <Label htmlFor={`priority-${value}`} className="font-normal">{label}</Label>
              </div>
            ))}
          </RadioGroup>
          <FieldError id="priority-error" message={errors.priority} />
        </fieldset>

        <div className="space-y-2 lg:col-span-2">
          <Label htmlFor="description">Descrição</Label>
          {/* Aviso fixo: não escrever segredos nos pedidos */}
          <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
            Não inclua passwords, tokens ou outros dados secretos.
          </p>
          <Textarea id="description" rows={8} className="bg-white" value={values.description}
            onChange={(e) => set('description')(e.target.value)} {...errorProps('description')} />
          <div className="flex justify-between gap-4">
            <FieldError id="description-error" message={errors.description} />
            <p className="ml-auto text-sm text-muted-foreground">{values.description.length}/{LIMITS.description}</p>
          </div>
        </div>

        {/* Erro geral do envio (rede, API em baixo, sessão terminada...) */}
        {submitError && (
          <Alert variant="destructive" className="lg:col-span-2">
            <AlertDescription>{submitError}</AlertDescription>
          </Alert>
        )}

        <Button type="submit" disabled={submitting} className="justify-self-start">
          {submitting ? 'A criar pedido…' : 'Criar pedido'}
        </Button>
      </form>
    </section>
  )
}
