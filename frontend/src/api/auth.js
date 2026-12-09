// Login e logout no backend (POST /auth/login e POST /auth/logout).
import { ApiError, baseUrl } from '@/api/tickets.js'

// Devolve { token, expiresAt, user: { id, email, displayName, role } }.
export async function login(email, password) {
  let response
  try {
    response = await fetch(baseUrl() + '/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
  } catch {
    throw new ApiError(0, 'Network error')
  }
  if (!response.ok) throw new ApiError(response.status)
  return response.json()
}

// Revoga o token no backend. Se falhar, a sessão local termina na mesma.
export function logout(token) {
  fetch(baseUrl() + '/auth/logout', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => {})
}
