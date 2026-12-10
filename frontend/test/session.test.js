import { afterEach, describe, expect, it } from 'vitest'
import { clearSession, getSession, saveSession } from '@/lib/session.js'

const TOKEN = 'a'.repeat(64)

afterEach(() => {
  clearSession()
  sessionStorage.clear()
})

describe('sessão', () => {
  it('guarda e lê uma sessão válida, sem espaços no nome', () => {
    const saved = saveSession({ token: TOKEN, role: 'collaborator', name: '  Colaborador Demo  ' })
    expect(saved).toEqual({ token: TOKEN, role: 'collaborator', name: 'Colaborador Demo' })
    expect(getSession()).toEqual(saved)
  })

  it('rejeita um perfil desconhecido', () => {
    expect(saveSession({ token: TOKEN, role: 'admin', name: 'Ana' })).toBeNull()
    expect(getSession()).toBeNull()
  })

  it('rejeita um token que não tem 64 caracteres hexadecimais', () => {
    expect(saveSession({ token: 'abc', role: 'technician', name: 'Ana' })).toBeNull()
    expect(saveSession({ token: 'g'.repeat(64), role: 'technician', name: 'Ana' })).toBeNull()
    expect(getSession()).toBeNull()
  })

  it('rejeita um nome vazio ou com mais de 160 caracteres', () => {
    expect(saveSession({ token: TOKEN, role: 'technician', name: '   ' })).toBeNull()
    expect(saveSession({ token: TOKEN, role: 'technician', name: 'x'.repeat(161) })).toBeNull()
  })

  it('termina a sessão com clearSession', () => {
    saveSession({ token: TOKEN, role: 'technician', name: 'Técnico Demo' })
    clearSession()
    expect(getSession()).toBeNull()
  })

  it('ignora dados corrompidos no armazenamento', () => {
    sessionStorage.setItem('supportdesk.session', '{não é json')
    expect(getSession()).toBeNull()
  })
})
