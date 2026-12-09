// Identidade declarada, guardada no browser; NÃO é autenticação.
// Quando houver autenticação a sério, substitui-se este ficheiro.
// Usa sessionStorage: cada separador tem a sua sessão (dá para mostrar
// um colaborador e um técnico lado a lado).
// memory é uma cópia de reserva para browsers que bloqueiam o armazenamento.
const KEY = 'supportdesk.session'
let memory = null

// Nomes dos perfis, usados no ecrã de entrada.
export const ROLE_LABELS = { employee: 'Colaborador', technician: 'Técnico de suporte' }

// Tamanho máximo do nome (igual ao da API).
export const NAME_MAX = 80

// Valida e limpa uma sessão: o perfil tem de ser conhecido e o nome ter 1 a 80 letras
// (sem espaços nas pontas). Se não for válida devolve null.
function normalize(value) {
  if (!value || typeof value !== 'object' || !Object.hasOwn(ROLE_LABELS, value.role)) return null
  const name = typeof value.name === 'string' ? value.name.trim() : ''
  if (name.length < 1 || name.length > NAME_MAX) return null
  return { role: value.role, name }
}

// Lê a sessão deste separador (ou null se não houver ou estiver corrompida).
export function getSession() {
  let raw
  try {
    raw = sessionStorage.getItem(KEY)
  } catch {
    return memory
  }
  try {
    return normalize(JSON.parse(raw))
  } catch {
    return null
  }
}

// Guarda a sessão (no separador e em memória) e devolve-a já limpa.
export function saveSession(session) {
  const value = normalize(session)
  memory = value
  try {
    sessionStorage.setItem(KEY, JSON.stringify(value))
  } catch {
    // Armazenamento bloqueado: o getSession usa a cópia em memory nesta página.
  }
  return value
}

// Termina a sessão (botão Sair, ou quando a API responde 401).
export function clearSession() {
  memory = null
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // Nada guardado, nada a limpar.
  }
}
