import { useState } from 'react'
import { Inbox, Search } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { PAGE_SIZE, userMessage } from '@/api/tickets.js'
import { PriorityBadge, StatusBadge } from '@/components/TicketBadges.jsx'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { useSession, useSignOutOnUnauthorized } from '@/hooks/useSession.jsx'
import { useTicketList } from '@/hooks/useTickets.js'
import {
  CATEGORY_LABELS, PRIORITY_LABELS, STATUS_LABELS, formatDate,
} from '@/lib/labels.js'
import { cn } from '@/lib/utils'

// Vistas da barra lateral: cada uma é uma regra que diz se um pedido entra.
// "Por responder" = ainda sem resposta do suporte e não fechado.
const VIEWS = [
  { id: 'all', label: 'Todos os pedidos', match: () => true },
  { id: 'pending', label: 'Por responder', match: (t) => !t.response && t.status !== 'closed' },
  { id: 'high', label: 'Alta prioridade', match: (t) => t.priority === 'high' },
  { id: 'closed', label: 'Fechados', match: (t) => t.status === 'closed' },
]

// Vistas que o colaborador vê.
const EMPLOYEE_VIEWS = ['all', 'closed']

// Valor do filtro que significa "sem filtro".
const ANY = 'any'

// Lê o número da página do URL (?page=2). Valores inválidos ou fora do limite da API voltam à página 1.
function parsePage(value) {
  if (!/^[1-9]\d*$/.test(value ?? '')) return 1
  const page = Number(value)
  return Number.isSafeInteger((page - 1) * PAGE_SIZE) ? page : 1
}

// Primeiras palavras da descrição numa só linha, para perceber o pedido sem o abrir.
function excerpt(text) {
  return (text ?? '').replace(/\s+/g, ' ').trim().slice(0, 140)
}

// Texto sem maiúsculas nem acentos, para a pesquisa não depender deles ("ligacao" encontra "ligação").
function plain(text) {
  return String(text ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

// Um filtro em lista (Categoria, Prioridade, Estado). O valor ANY mostra o nome do filtro.
function FilterSelect({ label, value, onChange, options }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className="w-full bg-white sm:w-44">
        <SelectValue placeholder={label} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ANY}>{label}: todos</SelectItem>
        {Object.entries(options).map(([key, text]) => (
          <SelectItem key={key} value={key}>{text}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

// Lista de pedidos: colaboradores veem os seus, técnicos veem todos. A página vem do URL (?page=N).
// À esquerda uma barra com vistas e contagens; por cima da tabela, pesquisa e filtros.
// Vistas, contagens, pesquisa e filtros trabalham só sobre os pedidos da página carregada (a API não
// tem pesquisa nem filtros), e a barra diz isso.
// A partir de lg é uma tabela; abaixo de lg cada linha passa a um bloco com a mesma informação.
// Os papéis ARIA ficam explícitos porque mudar o display da tabela pode fazê-los perder-se (Safari/VoiceOver).
export default function TicketListPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const page = parsePage(searchParams.get('page'))
  const { tickets, loading, error, retry } = useTicketList(page)
  const { session } = useSession()
  const isTechnician = session?.role === 'technician'
  const [view, setView] = useState('all')
  // O colaborador só tem as vistas Todos e Fechados; o técnico tem todas.
  const views = isTechnician ? VIEWS : VIEWS.filter((v) => EMPLOYEE_VIEWS.includes(v.id))
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState(ANY)
  const [priority, setPriority] = useState(ANY)
  const [status, setStatus] = useState(ANY)
  const count = tickets?.length ?? 0
  // Larguras das barras cinzentas enquanto carrega, uma por coluna (o técnico tem a coluna extra Pedido por).
  const skeletonWidths = ['w-8', 'w-64', 'w-28', 'w-20', 'w-20', ...(isTechnician ? ['w-24'] : []), 'w-28']
  const columns = skeletonWidths.length
  useSignOutOnUnauthorized(error)

  // Mudar de página muda o URL, por isso o botão voltar do browser funciona.
  const goToPage = (next) => setSearchParams(next === 1 ? {} : { page: String(next) })
  const open = (id) => navigate(`/tickets/${id}`)

  // Aplica a vista escolhida, a pesquisa e os filtros aos pedidos carregados.
  const needle = plain(query.trim())
  const filtersOn = needle !== '' || category !== ANY || priority !== ANY || status !== ANY
  const activeView = VIEWS.find((v) => v.id === view) ?? VIEWS[0]
  const visible = (tickets ?? []).filter((t) => activeView.match(t)
    && (category === ANY || t.category === category)
    && (priority === ANY || t.priority === priority)
    && (status === ANY || t.status === status)
    && (needle === '' || plain(`${t.id} ${t.title} ${t.description} ${t.createdBy ?? ''}`).includes(needle)))
  const narrowed = view !== 'all' || filtersOn
  const clearAll = () => {
    setView('all'); setQuery(''); setCategory(ANY); setPriority(ANY); setStatus(ANY)
  }

  const subtitle = loading || error || count === 0
    ? ''
    : narrowed
      ? `${visible.length} de ${count} ${count === 1 ? 'pedido' : 'pedidos'} nesta página`
      : `${count} ${count === 1 ? 'pedido' : 'pedidos'} nesta página`

  return (
    <section data-testid="ticket-list-page" className="lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-8">
      {/* Barra lateral: vistas com contagem (em ecrãs pequenos fica numa linha por cima) */}
      <aside aria-label="Vistas">
        <nav aria-label="Vistas" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:gap-1 lg:overflow-visible">
          {views.map((v) => {
            const total = (tickets ?? []).filter(v.match).length
            const active = v.id === view
            return (
              <button
                key={v.id}
                type="button"
                aria-current={active ? 'true' : undefined}
                onClick={() => setView(v.id)}
                className={cn(
                  'flex shrink-0 items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600',
                  active ? 'bg-blue-100 font-semibold text-blue-800' : 'text-gray-700 hover:bg-gray-100',
                )}
              >
                {v.label}
                <span className={cn('tabular-nums', active ? 'text-blue-800' : 'text-gray-600')}>
                  {loading || error ? '' : total}
                </span>
              </button>
            )
          })}
        </nav>
        <p className="mt-3 hidden px-3 text-xs text-gray-600 lg:block">Contagens e filtros da página atual.</p>
      </aside>

      <div className="mt-4 min-w-0 lg:mt-0">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-gray-900">
              {isTechnician ? 'Todos os pedidos' : 'Os meus pedidos'}
            </h1>
            <p className="mt-1 min-h-5 text-sm text-gray-600">{subtitle}</p>
          </div>
          {!isTechnician && (
            <Button asChild>
              <Link to="/tickets/new">Novo pedido</Link>
            </Button>
          )}
        </div>

        {/* Pesquisa e filtros (só quando há pedidos carregados para filtrar) */}
        {!error && !loading && count > 0 && (
          <div role="search" className="mt-5 flex flex-wrap gap-3">
            <div className="relative w-full sm:w-72">
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-gray-500" />
              <Input
                type="search"
                aria-label="Pesquisar pedidos"
                placeholder="Pesquisar pedidos..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="bg-white pl-9"
              />
            </div>
            <FilterSelect label="Categoria" value={category} onChange={setCategory} options={CATEGORY_LABELS} />
            <FilterSelect label="Prioridade" value={priority} onChange={setPriority} options={PRIORITY_LABELS} />
            <FilterSelect label="Estado" value={status} onChange={setStatus} options={STATUS_LABELS} />
            {narrowed && <Button variant="ghost" onClick={clearAll}>Limpar</Button>}
          </div>
        )}

        {/* Erro ao carregar, com botão para tentar de novo */}
        {error && (
          <Alert variant="destructive" className="mt-6">
            <AlertDescription className="flex items-center justify-between gap-4">
              {userMessage(error)}
              <Button variant="outline" size="sm" onClick={retry}>Tentar novamente</Button>
            </AlertDescription>
          </Alert>
        )}

        {/* Lista vazia (primeira página) */}
        {!error && !loading && tickets.length === 0 && page === 1 && (
          <div className="mt-6 flex flex-col items-center rounded-lg border border-gray-200 bg-white px-6 py-14 text-center">
            <span className="grid size-11 place-items-center rounded-full bg-gray-100 text-gray-500">
              <Inbox className="size-5" aria-hidden="true" />
            </span>
            <p className="mt-4 font-medium text-gray-900">Ainda não há pedidos registados.</p>
            {!isTechnician && (
              <Button asChild className="mt-5">
                <Link to="/tickets/new">Registar o primeiro pedido</Link>
              </Button>
            )}
          </div>
        )}

        {/* Tabela de pedidos e paginação */}
        {!error && (loading || tickets.length > 0 || page > 1) && (
          <div className="mt-6 overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <Table role="table" className="max-lg:block lg:min-w-[44rem]">
                <TableHeader className="bg-gray-50 max-lg:hidden">
                  <TableRow className="hover:bg-gray-50">
                    <TableHead className="w-20 pl-4 text-gray-600">Pedido</TableHead>
                    <TableHead className="text-gray-600">Assunto</TableHead>
                    <TableHead className="text-gray-600">Categoria</TableHead>
                    <TableHead className="text-gray-600">Prioridade</TableHead>
                    <TableHead className="text-gray-600">Estado</TableHead>
                    {isTechnician && <TableHead className="text-gray-600">Pedido por</TableHead>}
                    <TableHead className="pr-4 text-right text-gray-600">Criado em</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody role="rowgroup" className="max-lg:block">
                  {/* Enquanto carrega mostra linhas cinzentas; depois, uma linha por pedido */}
                  {loading
                    ? Array.from({ length: 5 }, (_, i) => (
                      <TableRow key={i} className="h-16 hover:bg-transparent max-lg:flex max-lg:h-auto max-lg:py-3">
                        {skeletonWidths.map((width, cell) => (
                          <TableCell
                            key={cell}
                            className={[
                              cell === 0 ? 'pl-4 max-lg:w-16' : '',
                              cell === 1 ? 'max-lg:flex-1' : '',
                              cell > 1 ? 'max-lg:hidden' : '',
                              cell === columns - 1 ? 'pr-4' : '',
                            ].join(' ')}
                          >
                            <Skeleton className={`h-4 ${width} ${cell === columns - 1 ? 'ml-auto' : ''}`} />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))
                    : visible.map((ticket) => (
                      <TableRow
                        key={ticket.id}
                        role="row"
                        className="relative h-16 cursor-pointer border-gray-100 transition-colors duration-150 ease-out hover:bg-gray-50 focus-within:bg-gray-50 max-lg:flex max-lg:h-auto max-lg:flex-wrap max-lg:items-center max-lg:gap-x-3 max-lg:gap-y-1 max-lg:py-3 max-lg:pr-4 max-lg:pl-[4.5rem]"
                        onClick={(event) => { if (!event.target.closest('a')) open(ticket.id) }}
                      >
                        {/* Em ecrãs pequenos o número fica à esquerda, fora do fluxo, alinhado com o assunto */}
                        <TableCell role="cell" className="pl-4 font-medium text-gray-500 max-lg:absolute max-lg:top-3 max-lg:left-4 max-lg:p-0">#{ticket.id}</TableCell>
                        {/* Na tabela o assunto fica com a largura que sobra; as outras colunas ajustam-se ao conteúdo */}
                        <TableCell role="cell" className="lg:w-full lg:max-w-0 max-lg:w-full max-lg:p-0">
                          <Link
                            to={`/tickets/${ticket.id}`}
                            className="block truncate rounded-sm font-medium text-gray-900 underline-offset-4 hover:text-blue-700 hover:underline focus-visible:text-blue-700 focus-visible:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                          >
                            {ticket.title}
                          </Link>
                          <p className="mt-0.5 truncate text-sm text-gray-600">{excerpt(ticket.description)}</p>
                        </TableCell>
                        <TableCell role="cell" className="text-gray-700 max-lg:order-1 max-lg:p-0 max-lg:text-sm">{CATEGORY_LABELS[ticket.category] ?? ticket.category}</TableCell>
                        <TableCell role="cell" className="max-lg:p-0"><PriorityBadge priority={ticket.priority} /></TableCell>
                        <TableCell role="cell" className="max-lg:p-0"><StatusBadge status={ticket.status} /></TableCell>
                        {isTechnician && <TableCell role="cell" className="text-gray-700 max-lg:order-1 max-lg:p-0 max-lg:text-sm max-lg:before:content-['por_']">{ticket.createdBy ?? '—'}</TableCell>}
                        <TableCell role="cell" className="pr-4 text-right text-gray-600 max-lg:order-1 max-lg:p-0 max-lg:text-sm max-lg:before:content-['em_']">{formatDate(ticket.createdAt)}</TableCell>
                      </TableRow>
                    ))}
                  {!loading && tickets.length === 0 && (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={columns} className="py-8 text-center text-gray-600">Não há pedidos nesta página.</TableCell>
                    </TableRow>
                  )}
                  {!loading && tickets.length > 0 && visible.length === 0 && (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={columns} className="py-8 text-center text-gray-600">
                        Nenhum pedido desta página corresponde à vista ou aos filtros.
                        {' '}
                        <button type="button" onClick={clearAll} className="font-medium text-blue-700 underline underline-offset-4">Limpar</button>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
            <nav aria-label="Paginação" className="flex items-center justify-between border-t border-gray-200 px-4 py-3">
              <span className="text-sm text-gray-600">Página {page}</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={loading || page === 1} onClick={() => goToPage(page - 1)}>Anterior</Button>
                <Button variant="outline" size="sm" disabled={loading || count < PAGE_SIZE} onClick={() => goToPage(page + 1)}>Seguinte</Button>
              </div>
            </nav>
          </div>
        )}
      </div>
    </section>
  )
}
