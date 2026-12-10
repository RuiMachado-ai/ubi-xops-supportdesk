import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, createTicket, getTicket, listTickets, updateTicket, userMessage } from '@/api/tickets.js'
import { clearSession, saveSession } from '@/lib/session.js'

const TOKEN = 'b'.repeat(64)

const reply = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body })

let fetchMock

beforeEach(() => {
  saveSession({ token: TOKEN, role: 'technician', name: 'Técnico Demo' })
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
  clearSession()
  sessionStorage.clear()
})

describe('listTickets', () => {
  it('pede a página certa com o token Bearer e mostra quem criou o pedido', async () => {
    fetchMock.mockResolvedValue(reply([{ id: 1, creatorId: 7, title: 'Sem rede' }]))
    const tickets = await listTickets({ limit: 20, offset: 40 })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/tickets?limit=20&offset=40')
    expect(init.headers.Authorization).toBe(`Bearer ${TOKEN}`)
    expect(tickets[0].createdBy).toBe('Colaborador n.º 7')
  })

  it('transforma a resposta 401 em ApiError com o código HTTP', async () => {
    fetchMock.mockResolvedValue(reply({ error: 'unauthorized' }, 401))
    await expect(listTickets()).rejects.toMatchObject({ name: 'ApiError', status: 401 })
  })

  it('transforma uma falha de rede em ApiError com status 0', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(listTickets()).rejects.toMatchObject({ status: 0 })
  })
})

describe('getTicket', () => {
  it('usa como resposta o último comentário de quem não criou o pedido', async () => {
    fetchMock
      .mockResolvedValueOnce(reply({ id: 3, creatorId: 7, status: 'in_progress' }))
      .mockResolvedValueOnce(
        reply([
          { authorId: 7, body: 'Dúvida do colaborador', createdAt: '2026-12-09T10:00:00.000Z' },
          { authorId: 2, body: 'Primeira resposta', createdAt: '2026-12-09T11:00:00.000Z' },
          { authorId: 2, body: 'Resposta final', createdAt: '2026-12-09T12:00:00.000Z' },
        ]),
      )
    const ticket = await getTicket(3)
    expect(fetchMock.mock.calls[1][0]).toBe('/api/tickets/3/comments?limit=100')
    expect(ticket.response).toBe('Resposta final')
    expect(ticket.respondedBy).toBe('Equipa de suporte')
    expect(ticket.respondedAt).toBe('2026-12-09T12:00:00.000Z')
  })

  it('não mostra resposta quando só o criador comentou', async () => {
    fetchMock
      .mockResolvedValueOnce(reply({ id: 4, creatorId: 7, status: 'open' }))
      .mockResolvedValueOnce(reply([{ authorId: 7, body: 'Mais detalhes', createdAt: '2026-12-09T10:00:00.000Z' }]))
    const ticket = await getTicket(4)
    expect(ticket.response).toBeNull()
    expect(ticket.respondedBy).toBeNull()
  })
})

describe('updateTicket', () => {
  it('muda o estado, grava a resposta como comentário e volta a ler o pedido', async () => {
    fetchMock
      .mockResolvedValueOnce(reply({}))
      .mockResolvedValueOnce(reply({}))
      .mockResolvedValueOnce(reply({ id: 5, creatorId: 7, status: 'in_progress' }))
      .mockResolvedValueOnce(reply([{ authorId: 2, body: 'Olá', createdAt: '2026-12-09T12:00:00.000Z' }]))
    const ticket = await updateTicket(5, { status: 'in_progress', response: 'Olá' })

    const [statusUrl, statusInit] = fetchMock.mock.calls[0]
    expect(statusUrl).toBe('/api/tickets/5/status')
    expect(statusInit.method).toBe('PATCH')
    expect(statusInit.body).toBe(JSON.stringify({ status: 'in_progress' }))

    const [commentUrl, commentInit] = fetchMock.mock.calls[1]
    expect(commentUrl).toBe('/api/tickets/5/comments')
    expect(commentInit.method).toBe('POST')
    expect(commentInit.body).toBe(JSON.stringify({ body: 'Olá' }))

    expect(fetchMock).toHaveBeenCalledTimes(4)
    expect(ticket.response).toBe('Olá')
  })
})

describe('createTicket', () => {
  it('envia o pedido em JSON por POST', async () => {
    fetchMock.mockResolvedValue(reply({ id: 9, creatorId: 7 }))
    const data = { title: 'Monitor sem imagem', category: 'hardware', priority: 'low' }
    const ticket = await createTicket(data)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/tickets')
    expect(init.method).toBe('POST')
    expect(init.headers['Content-Type']).toBe('application/json')
    expect(init.body).toBe(JSON.stringify(data))
    expect(ticket.createdBy).toBe('Colaborador n.º 7')
  })
})

describe('userMessage', () => {
  it.each([
    [401, 'A sua sessão terminou. Entre novamente.'],
    [403, 'Este perfil não pode fazer esta ação.'],
    [400, 'Verifique os campos do pedido.'],
    [404, 'Pedido não encontrado.'],
    [409, 'Esta mudança de estado não é permitida.'],
    [429, 'Demasiadas tentativas. Aguarde alguns minutos.'],
    [0, 'Serviço indisponível, tente mais tarde.'],
  ])('para o código %i devolve a mensagem em português', (status, message) => {
    expect(userMessage(new ApiError(status))).toBe(message)
  })
})
