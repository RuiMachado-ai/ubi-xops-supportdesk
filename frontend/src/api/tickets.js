// Único ficheiro (com auth.js) que conhece os endereços e o formato da API.
// Se a API mudar, só é preciso mexer aqui.
import { getSession } from '@/lib/session.js'

// Quantos pedidos por página na lista.
export const PAGE_SIZE = 20

// Erro com o código HTTP (status) para as páginas decidirem o que mostrar.
// status 0 = a API nem respondeu (falha de rede).
export class ApiError extends Error {
  constructor(status, message = `Request failed with status ${status}`) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

// Endereço da API. Por omissão usa /api, que o servidor do Vite encaminha para o backend
// (ver vite.config.js); assim o browser não faz pedidos entre origens e não é preciso CORS.
export function baseUrl() {
  return (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '')
}

// Cabeçalho com o token da sessão (o backend exige Authorization: Bearer).
function authHeaders() {
  const session = getSession()
  return session ? { Authorization: `Bearer ${session.token}` } : {}
}

const JSON_HEADERS = { 'Content-Type': 'application/json' }

// Faz o pedido HTTP: junta o token, converte falhas em ApiError e devolve o JSON da resposta.
async function request(path, init = {}) {
  let response
  try {
    response = await fetch(baseUrl() + path, { ...init, headers: { ...init.headers, ...authHeaders() } })
  } catch (error) {
    // AbortError = pedido cancelado de propósito (ex.: saímos da página); não é falha de rede.
    if (error?.name === 'AbortError') throw error
    throw new ApiError(0, 'Network error')
  }
  if (!response.ok) throw new ApiError(response.status)
  return response.json()
}

// O backend devolve creatorId (número); o ecrã mostra um texto.
function normalizeTicket(ticket) {
  return {
    ...ticket,
    createdBy: ticket.creatorId ? `Colaborador n.º ${ticket.creatorId}` : undefined,
    response: null,
    respondedBy: null,
    respondedAt: null,
  }
}

// GET /tickets?limit=...&offset=... : uma página de pedidos.
export async function listTickets({ limit = PAGE_SIZE, offset = 0, signal } = {}) {
  const query = new URLSearchParams({ limit: String(limit), offset: String(offset) })
  const tickets = await request(`/tickets?${query}`, { signal })
  return tickets.map(normalizeTicket)
}

// GET /tickets/:id e GET /tickets/:id/comments : um pedido com a resposta do suporte.
// A resposta é o último comentário de quem não criou o pedido.
export async function getTicket(id, { signal } = {}) {
  const safeId = encodeURIComponent(id)
  const ticket = await request(`/tickets/${safeId}`, { signal })
  const comments = await request(`/tickets/${safeId}/comments?limit=100`, { signal })
  const reply = [...comments].reverse().find((comment) => comment.authorId !== ticket.creatorId)
  return {
    ...normalizeTicket(ticket),
    response: reply?.body ?? null,
    respondedBy: reply ? 'Equipa de suporte' : null,
    respondedAt: reply?.createdAt ?? null,
  }
}

// POST /tickets : cria um pedido.
export async function createTicket(data) {
  const ticket = await request('/tickets', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(data),
  })
  return normalizeTicket(ticket)
}

// Estado (PATCH /tickets/:id/status) e/ou resposta (POST /tickets/:id/comments), só técnicos.
// changes leva só o que mudou. Devolve o pedido já atualizado.
export async function updateTicket(id, changes) {
  const safeId = encodeURIComponent(id)
  if (changes.status) {
    await request(`/tickets/${safeId}/status`, {
      method: 'PATCH',
      headers: JSON_HEADERS,
      body: JSON.stringify({ status: changes.status }),
    })
  }
  if (changes.response) {
    await request(`/tickets/${safeId}/comments`, {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ body: changes.response }),
    })
  }
  return getTicket(id)
}

// Texto para o utilizador em cada tipo de erro (sem detalhes técnicos).
export function userMessage(error) {
  if (error?.status === 401) return 'A sua sessão terminou. Entre novamente.'
  if (error?.status === 403) return 'Este perfil não pode fazer esta ação.'
  if (error?.status === 400) return 'Verifique os campos do pedido.'
  if (error?.status === 404) return 'Pedido não encontrado.'
  if (error?.status === 409) return 'Esta mudança de estado não é permitida.'
  if (error?.status === 429) return 'Demasiadas tentativas. Aguarde alguns minutos.'
  return 'Serviço indisponível, tente mais tarde.'
}
