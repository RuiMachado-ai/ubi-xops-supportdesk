import { CATEGORY_LABELS, PRIORITY_LABELS } from '@/lib/labels.js'

// Espelha as regras da API (backend/src/app.js) para avisar o utilizador antes de enviar;
// quem decide continua a ser a API.
export const LIMITS = { title: 160, affectedService: 160, description: 5000 }

// Valida um texto: devolve a mensagem de erro, ou null se estiver bem.
// Conta sem os espaços das pontas.
function textError(value, max, emptyMessage, tooLongMessage) {
  const length = (value ?? '').trim().length
  if (length === 0) return emptyMessage
  if (length > max) return tooLongMessage
  return null
}

// Valida o formulário todo. Devolve um objeto só com os campos com erro,
// ex.: { title: Indique um título. } (objeto vazio = tudo válido).
export function validateTicket(values) {
  const errors = {
    title: textError(values.title, LIMITS.title, 'Indique um título.', `O título tem no máximo ${LIMITS.title} caracteres.`),
    category: Object.hasOwn(CATEGORY_LABELS, values.category) ? null : 'Escolha uma categoria.',
    affectedService: textError(values.affectedService, LIMITS.affectedService, 'Indique o equipamento ou serviço afetado.', `Use no máximo ${LIMITS.affectedService} caracteres.`),
    priority: Object.hasOwn(PRIORITY_LABELS, values.priority) ? null : 'Escolha uma prioridade.',
    description: textError(values.description, LIMITS.description, 'Descreva o problema.', `A descrição tem no máximo ${LIMITS.description} caracteres.`),
  }
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message))
}
