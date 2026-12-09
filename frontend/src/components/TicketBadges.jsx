import { Badge } from '@/components/ui/badge'
import { PRIORITY_LABELS, STATUS_LABELS } from '@/lib/labels.js'
import { cn } from '@/lib/utils'

// Cores das pílulas por prioridade e por estado (padrão de helpdesk).
// Cada par fundo/texto cumpre contraste AA, e há sempre texto e ponto: a cor nunca é a única pista.
const PRIORITY_STYLES = {
  high: 'bg-red-100 text-red-800',
  medium: 'bg-amber-100 text-amber-900',
  low: 'bg-gray-100 text-gray-700',
}

const STATUS_STYLES = {
  open: 'bg-blue-100 text-blue-800',
  in_progress: 'bg-violet-100 text-violet-800',
  closed: 'bg-emerald-100 text-emerald-800',
}

// Pílula com um ponto da mesma cor do texto.
function Pill({ className, children }) {
  return (
    <Badge variant="secondary" className={cn('gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium', className)}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {children}
    </Badge>
  )
}

// Distintivo da prioridade (Baixa / Média / Alta).
export function PriorityBadge({ priority }) {
  return <Pill className={PRIORITY_STYLES[priority]}>{PRIORITY_LABELS[priority] ?? priority}</Pill>
}

// Distintivo do estado (Aberto / Em curso / Fechado).
export function StatusBadge({ status }) {
  return <Pill className={STATUS_STYLES[status]}>{STATUS_LABELS[status] ?? status}</Pill>
}

// A etiqueta amarela com o número do pedido (#7). Hoje só o detalhe a usa: a lista já mostra o número simples
// (padrão de helpdesk) e o detalhe segue-o quando for trabalhado.
export function TicketTag({ id, size = 'sm' }) {
  return (
    <span
      className={cn(
        'inline-block rounded-sm bg-tag font-bold text-tag-foreground',
        size === 'lg' ? 'px-3 py-1 text-3xl' : 'px-1.5 py-0.5 text-sm',
      )}
    >
      #{id}
    </span>
  )
}
