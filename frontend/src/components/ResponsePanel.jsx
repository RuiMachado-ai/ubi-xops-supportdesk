import { useState } from 'react'
import { toast } from 'sonner'
import { updateTicket, userMessage } from '@/api/tickets.js'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Textarea } from '@/components/ui/textarea'
import { useSignOutOnUnauthorized } from '@/hooks/useSession.jsx'
import { STATUS_LABELS } from '@/lib/labels.js'

// Tamanho máximo da resposta (igual ao da API).
const RESPONSE_MAX = 5000

// Compara o que o técnico escreveu com o que já está guardado e monta só o que mudou.
// Devolve { changes } (o que enviar) ou { changes, error } (mensagem para mostrar).
function collectChanges(ticket, status, response) {
  const changes = {}
  if (status !== ticket.status) changes.status = status
  // A resposta compara-se sem espaços nas pontas: espaços a mais não contam como resposta nova
  // (nem mudam quem respondeu).
  const trimmed = response.trim()
  const saved = ticket.response ?? ''
  if (!trimmed) {
    if (saved) return { changes, error: 'A resposta guardada não pode ser apagada.' }
    if (response !== '') return { changes, error: 'Escreva a resposta ou apague o texto.' }
  } else if (trimmed !== saved) {
    if (trimmed.length > RESPONSE_MAX) return { changes, error: `A resposta tem no máximo ${RESPONSE_MAX} caracteres.` }
    changes.response = trimmed
  }
  return { changes }
}

// Painel Responder (só técnicos): mudar o estado e escrever a resposta.
// onSaved avisa a página com o pedido já atualizado.
export default function ResponsePanel({ ticket, onSaved }) {
  const [status, setStatus] = useState(ticket.status)
  const [response, setResponse] = useState(ticket.response ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [message, setMessage] = useState(null)
  useSignOutOnUnauthorized(error)

  // pending = alterações por guardar. O botão só fica ativo se houver algo para guardar
  // (ou um erro para explicar).
  const pending = collectChanges(ticket, status, response)
  const dirty = Boolean(pending.error) || Object.keys(pending.changes).length > 0

  // Guardar: valida, envia só o que mudou e atualiza o ecrã.
  // Em caso de erro mantém o que o técnico escreveu.
  async function handleSubmit(event) {
    event.preventDefault()
    // Evita enviar duas vezes se clicarem depressa.
    if (saving) return
    const { changes, error: invalid } = pending
    setError(null)
    setMessage(invalid ?? null)
    if (invalid || Object.keys(changes).length === 0) return

    setSaving(true)
    try {
      const saved = await updateTicket(String(ticket.id), changes)
      setStatus(saved.status)
      setResponse(saved.response ?? '')
      onSaved(saved)
      toast.success('Resposta guardada')
    } catch (failure) {
      setError(failure)
      setMessage(userMessage(failure))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section aria-labelledby="respond-heading" className="mt-6 rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
      <h2 id="respond-heading" className="text-lg font-bold">Responder</h2>
      <form noValidate onSubmit={handleSubmit} className="mt-4 space-y-6">
        <fieldset className="space-y-2">
          <legend id="status-legend" className="text-sm font-medium">Estado</legend>
          <RadioGroup value={status} onValueChange={setStatus} aria-labelledby="status-legend" className="flex flex-wrap gap-6">
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <div key={value} className="flex items-center gap-2">
                <RadioGroupItem id={`status-${value}`} value={value} />
                <Label htmlFor={`status-${value}`} className="font-normal">{label}</Label>
              </div>
            ))}
          </RadioGroup>
        </fieldset>

        <div className="space-y-2">
          <Label htmlFor="response">Resposta</Label>
          <Textarea id="response" rows={5} value={response} onChange={(e) => setResponse(e.target.value)}
            aria-describedby="response-count" />
          <p id="response-count" className="text-right text-sm text-muted-foreground">{response.length}/{RESPONSE_MAX}</p>
        </div>

        {message && (
          <Alert variant="destructive">
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        )}

        <Button type="submit" disabled={!dirty || saving}>
          {saving ? 'A guardar…' : 'Guardar resposta'}
        </Button>
      </form>
    </section>
  )
}
