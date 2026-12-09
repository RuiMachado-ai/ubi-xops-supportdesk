// Único ficheiro que conhece os endereços e o formato da API.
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

// Endereço da API: vem de VITE_API_URL (ficheiro .env); sem ele usa o servidor local.
const DEFAULT_API_URL = 'http://localhost:3000'

function baseUrl() {
  return (import.meta.env.VITE_API_URL || DEFAULT_API_URL).replace(/\/+$/, '')
}

// Cabeçalhos com o perfil e o nome da sessão. O nome vai codificado
// (ex.: João -> Jo%C3%A3o) porque os cabeçalhos HTTP não aceitam acentos.
function identityHeaders() {
  const session = getSession()
  return session ? { 'X-User-Role': session.role, 'X-User-Name': encodeURIComponent(session.name) } : {}
}

// Faz o pedido HTTP: junta os cabeçalhos de identidade, converte falhas em ApiError
// e devolve o JSON da resposta.
async function request(path, init = {}) {
  let response
  try {
    response = await fetch(baseUrl() + path, { ...init, headers: { ...init.headers, ...identityHeaders() } })
  } catch (error) {
    // AbortError = pedido cancelado de propósito (ex.: saímos da página); não é falha de rede.
    if (error?.name === 'AbortError') throw error
    throw new ApiError(0, 'Network error')
  }
  if (!response.ok) throw new ApiError(response.status)
  return response.json()
}

// GET /tickets?limit=...&offset=... : uma página de pedidos.
export function listTickets({ limit = PAGE_SIZE, offset = 0, signal } = {}) {
  const query = new URLSearchParams({ limit: String(limit), offset: String(offset) })
  return request(`/tickets?${query}`, { signal })
}

// GET /tickets/:id : um pedido.
export function getTicket(id, { signal } = {}) {
  return request(`/tickets/${encodeURIComponent(id)}`, { signal })
}

// POST /tickets : cria um pedido (só colaboradores).
export function createTicket(data) {
  return request('/tickets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
}

// PATCH /tickets/:id : estado e/ou resposta (só técnicos); changes leva só o que mudou.
export function updateTicket(id, changes) {
  return request(`/tickets/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(changes),
  })
}

// Texto para o utilizador em cada tipo de erro (sem detalhes técnicos).
export function userMessage(error) {
  if (error?.status === 401) return 'A sua sessão terminou. Entre novamente.'
  if (error?.status === 403) return 'Este perfil não pode fazer esta ação.'
  if (error?.status === 400) return 'Verifique os campos do pedido.'
  if (error?.status === 404) return 'Pedido não encontrado.'
  return 'Serviço indisponível, tente mais tarde.'
}
