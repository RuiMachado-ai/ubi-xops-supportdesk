import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { login } from '@/api/auth.js'
import { ApiError } from '@/api/tickets.js'
import { SessionProvider } from '@/hooks/useSession.jsx'
import { clearSession, getSession } from '@/lib/session.js'
import LoginPage from '@/pages/LoginPage.jsx'

vi.mock('@/api/auth.js', () => ({ login: vi.fn(), logout: vi.fn() }))

function renderLogin() {
  return render(
    <MemoryRouter>
      <SessionProvider>
        <LoginPage />
      </SessionProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  login.mockReset()
  clearSession()
  sessionStorage.clear()
})

describe('LoginPage', () => {
  it('envia o email e a password escritos e guarda a sessão', async () => {
    login.mockResolvedValue({ token: 'c'.repeat(64), user: { role: 'technician', displayName: 'Técnico Demo' } })
    const user = userEvent.setup()
    renderLogin()
    await user.type(screen.getByLabelText('Email'), 'tecnico@exemplo.pt')
    await user.type(screen.getByLabelText('Password'), 'segredo-123')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(login).toHaveBeenCalledWith('tecnico@exemplo.pt', 'segredo-123')
    await waitFor(() => expect(getSession()).toMatchObject({ role: 'technician', name: 'Técnico Demo' }))
  })

  it('mostra um erro quando a conta é recusada (401)', async () => {
    login.mockRejectedValue(new ApiError(401))
    const user = userEvent.setup()
    renderLogin()
    await user.type(screen.getByLabelText('Email'), 'ana@exemplo.pt')
    await user.type(screen.getByLabelText('Password'), 'errada')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByText('Email ou password incorretos.')).toBeInTheDocument()
    expect(getSession()).toBeNull()
  })

  it('não chama a API com os campos vazios', async () => {
    const user = userEvent.setup()
    renderLogin()
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByText('Indique o email e a password.')).toBeInTheDocument()
    expect(login).not.toHaveBeenCalled()
  })
})
