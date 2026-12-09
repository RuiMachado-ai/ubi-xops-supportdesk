import { Link, useParams } from 'react-router'
import { userMessage } from '@/api/tickets.js'
import { PriorityBadge, StatusBadge } from '@/components/TicketBadges.jsx'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import ResponsePanel from '@/components/ResponsePanel.jsx'
import { useSession, useSignOutOnUnauthorized } from '@/hooks/useSession.jsx'
import { useTicket } from '@/hooks/useTickets.js'
import { CATEGORY_LABELS, formatDate } from '@/lib/labels.js'

// Link para voltar à lista.
function BackLink() {
  return (
    <Link to="/tickets" className="rounded-sm text-sm text-gray-600 underline-offset-4 hover:text-blue-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">
      <span aria-hidden="true">← </span>Voltar à lista
    </Link>
  )
}

// Um par rótulo + valor da ficha do pedido.
function Field({ label, children }) {
  return (
    <div>
      <dt className="text-xs font-medium text-gray-600">{label}</dt>
      <dd className="mt-1 text-sm text-gray-900">{children}</dd>
    </div>
  )
}

// Detalhe de um pedido. O colaborador vê a resposta do suporte; o técnico vê o painel para responder.
export default function TicketDetailPage() {
  const { id } = useParams()
  const { ticket, setTicket, loading, error, retry } = useTicket(id)
  const { session } = useSession()
  const isTechnician = session?.role === 'technician'
  useSignOutOnUnauthorized(error)
  // 404 (não existe ou é de outro colaborador) e 400 (id inválido) mostram a mesma mensagem: não encontrado.
  const notFound = error?.status === 404 || error?.status === 400

  return (
    <section data-testid="ticket-detail-page">
      <BackLink />

      {/* A carregar */}
      {loading && <Skeleton className="mt-6 h-64 w-full" />}

      {/* Pedido inexistente, de outro colaborador ou com id inválido */}
      {notFound && (
        <div className="mt-6">
          <h1 className="text-2xl font-bold">Pedido não encontrado</h1>
          <p className="mt-2 text-muted-foreground">Não existe nenhum pedido com o número {id}.</p>
        </div>
      )}

      {/* Outros erros (rede, API em baixo...) */}
      {error && !notFound && (
        <Alert variant="destructive" className="mt-6">
          <AlertDescription className="flex items-center justify-between gap-4">
            {userMessage(error)}
            <Button variant="outline" size="sm" onClick={retry}>Tentar novamente</Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Ficha do pedido: conteúdo à esquerda, propriedades à direita (padrão de helpdesk) */}
      {ticket && !loading && (
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="min-w-0">
            <article className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
              <p className="text-sm font-medium text-gray-600">Pedido <span>#{ticket.id}</span></p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-gray-900">{ticket.title}</h1>
              <h2 className="mt-6 text-xs font-medium text-gray-600">Descrição</h2>
              <p className="mt-1 max-w-prose whitespace-pre-wrap text-gray-900">{ticket.description}</p>
              {/* Só o colaborador vê aqui a resposta; o técnico responde no painel em baixo */}
              {!isTechnician && (
                <div className="mt-6 rounded-md bg-gray-50 p-4">
                  <h2 className="text-xs font-medium text-gray-600">Resposta do suporte</h2>
                  {ticket.response ? (
                    <>
                      <p className="mt-1 max-w-prose whitespace-pre-wrap text-gray-900">{ticket.response}</p>
                      <p className="mt-2 text-sm text-gray-600">
                        Respondido por {ticket.respondedBy} em {formatDate(ticket.respondedAt)}
                      </p>
                    </>
                  ) : (
                    <p className="mt-1 text-gray-900">A equipa de suporte ainda não respondeu.</p>
                  )}
                </div>
              )}
            </article>
            {/* Painel de resposta (só técnicos), por baixo do pedido e ao lado das propriedades. A key faz o painel recomeçar ao mudar de pedido */}
            {isTechnician && <ResponsePanel key={ticket.id} ticket={ticket} onSaved={setTicket} />}
          </div>
          <dl className="space-y-4 rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
            <Field label="Estado"><StatusBadge status={ticket.status} /></Field>
            <Field label="Prioridade"><PriorityBadge priority={ticket.priority} /></Field>
            <Field label="Categoria">{CATEGORY_LABELS[ticket.category] ?? ticket.category}</Field>
            <Field label="Equipamento ou serviço afetado">{ticket.affectedService}</Field>
            <Field label="Pedido por">{ticket.createdBy}</Field>
            <Field label="Criado em">{formatDate(ticket.createdAt)}</Field>
          </dl>
        </div>
      )}

    </section>
  )
}
