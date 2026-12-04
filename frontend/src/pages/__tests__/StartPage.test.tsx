import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { AuthContext } from '../../auth'
import { AuthContextType } from '../../auth/types'
import { ThemeProvider } from '../../ui/ThemeContext'
import { StartPage } from '../StartPage'

describe('StartPage (Public Landing)', () => {
  const unauthContext: AuthContextType = {
    user: null,
    idToken: null,
    isLoading: false,
    login: vi.fn(),
    signUp: vi.fn(),
    confirmSignUp: vi.fn(),
    logout: vi.fn(),
    getIdToken: () => null,
  }

  beforeEach(() => {
    window.localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
  })

  it('renders bright public Start page for signed-out visitors without unapproved certification claims', () => {
    render(
      <ThemeProvider>
        <AuthContext.Provider value={unauthContext}>
          <MemoryRouter initialEntries={['/']}>
            <Routes>
              <Route path="/" element={<StartPage />} />
              <Route path="/login" element={<div>Login View</div>} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      </ThemeProvider>
    )

    expect(screen.getByTestId('start-page')).toBeInTheDocument()
    expect(screen.getByTestId('transparency-card')).toBeInTheDocument()
    expect(screen.getByTestId('hero-btn-signin')).toHaveAttribute('href', '/login')

    const text = document.body.textContent?.toLowerCase() || ''
    expect(text).not.toContain('unhackable')
    expect(text).not.toMatch(/\bcertified\b/)
  })

  it('redirects signed-in users from / to /chat', () => {
    const authContext: AuthContextType = {
      ...unauthContext,
      user: {
        email: 'admin@acme.example.com',
        tenant_id: 'acme',
        roles: ['admin'],
        role: 'admin',
        sub: 'u-1',
      },
      idToken: 'tok',
      getIdToken: () => 'tok',
    }

    render(
      <ThemeProvider>
        <AuthContext.Provider value={authContext}>
          <MemoryRouter initialEntries={['/']}>
            <Routes>
              <Route path="/" element={<StartPage />} />
              <Route path="/chat" element={<div data-testid="chat-redirect-target">Chat View</div>} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      </ThemeProvider>
    )

    expect(screen.getByTestId('chat-redirect-target')).toBeInTheDocument()
    expect(screen.queryByTestId('start-page')).not.toBeInTheDocument()
  })

  it('runs both local interactive explainers client-side cleanly', () => {
    render(
      <ThemeProvider>
        <AuthContext.Provider value={unauthContext}>
          <MemoryRouter initialEntries={['/']}>
            <StartPage />
          </MemoryRouter>
        </AuthContext.Provider>
      </ThemeProvider>
    )

    const piiInput = screen.getByTestId('input-local-pii')
    fireEvent.change(piiInput, { target: { value: 'Email test@corp.com PAN ABCPB1234F' } })
    expect(screen.getByTestId('output-local-pii')).toHaveTextContent('[EMAIL_REDACTED]')
    expect(screen.getByTestId('output-local-pii')).toHaveTextContent('[IN_PAN_REDACTED]')

    fireEvent.click(screen.getByTestId('btn-preview-role-intern'))
    expect(screen.getByTestId('preview-doc-handbook')).toHaveTextContent('Allowed')
    expect(screen.getByTestId('preview-doc-compensation')).toHaveTextContent('Blocked')
  })
})
