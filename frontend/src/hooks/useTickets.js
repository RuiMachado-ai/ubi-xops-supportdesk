import { useCallback, useEffect, useState } from 'react'
import { PAGE_SIZE, getTicket, listTickets } from '@/api/tickets.js'

// Hook genérico: corre load(signal) quando load ou o contador de tentativas mudam
// e cancela os pedidos antigos.
// O resultado lembra qual pedido o produziu; assim loading é calculado em vez de guardado
// (evita mostrar dados de uma página anterior).
function useRequest(load) {
  const [result, setResult] = useState({ load: null, attempt: -1, data: null, error: null })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    // AbortController permite cancelar o pedido se a página mudar ou fechar antes de chegar a resposta.
    const controller = new AbortController()
    load(controller.signal).then(
      (data) => setResult({ load, attempt, data, error: null }),
      (error) => {
        if (error?.name !== 'AbortError') setResult({ load, attempt, data: null, error })
      },
    )
    // Limpeza: ao sair ou mudar de página, cancela o pedido em curso.
    return () => controller.abort()
  }, [load, attempt])

  // Botão Tentar novamente: mudar o contador faz o efeito correr outra vez.
  const retry = useCallback(() => setAttempt((n) => n + 1), [])
  // Substitui os dados carregados (ex.: depois de guardar uma resposta) sem fazer novo pedido.
  const setData = useCallback((data) => setResult({ load, attempt, data, error: null }), [load, attempt])
  const loading = result.load !== load || result.attempt !== attempt
  return {
    data: loading ? null : result.data,
    error: loading ? null : result.error,
    loading,
    retry,
    setData,
  }
}

// Lista de pedidos de uma página (page começa em 1). Devolve { tickets, loading, error, retry }.
export function useTicketList(page) {
  const load = useCallback(
    (signal) => listTickets({ limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE, signal }),
    [page],
  )
  const { data, setData: setTickets, ...rest } = useRequest(load)
  return { tickets: data, setTickets, ...rest }
}

// Um pedido pelo id. Devolve { ticket, setTicket, loading, error, retry }.
export function useTicket(id) {
  const load = useCallback((signal) => getTicket(id, { signal }), [id])
  const { data, setData, ...rest } = useRequest(load)
  return { ticket: data, setTicket: setData, ...rest }
}
