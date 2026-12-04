import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ThemeProvider } from '../ThemeContext'
import { useTheme } from '../useTheme'
import { Layout } from '../../components/Layout'
import { AuthContext } from '../../auth'
import { AuthContextType } from '../../auth/types'

const ThemeProbe = () => {
  const { theme, toggleTheme } = useTheme()
  return (
    <button type="button" onClick={toggleTheme} data-testid="probe-toggle">
      {theme}
    </button>
  )
}

describe('Light-first ThemeProvider & Layout toggle', () => {
  beforeEach(() => {
    window.localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
  })

  it('defaults to light theme regardless of system preference and persists only theme key', () => {
    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>
    )

    expect(screen.getByTestId('probe-toggle')).toHaveTextContent('light')
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    expect(window.localStorage.getItem('theme')).toBe('light')

    fireEvent.click(screen.getByTestId('probe-toggle'))
    expect(screen.getByTestId('probe-toggle')).toHaveTextContent('dim')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dim')
    expect(window.localStorage.getItem('theme')).toBe('dim')
  })

  it('renders Layout sidebar, greeting, and theme switcher', () => {
    const mockAuth: AuthContextType = {
      user: { email: 'admin@acme.example.com', tenant_id: 'acme', roles: ['admin'], role: 'admin', sub: 'u-1' },
      idToken: 'tok',
      isLoading: false,
      login: async () => {},
      signUp: async () => ({ userConfirmed: true }),
      confirmSignUp: async () => {},
      logout: () => {},
      getIdToken: () => 'tok',
    }

    render(
      <ThemeProvider>
        <AuthContext.Provider value={mockAuth}>
          <MemoryRouter initialEntries={['/chat']}>
            <Layout />
          </MemoryRouter>
        </AuthContext.Provider>
      </ThemeProvider>
    )

    expect(screen.getByTestId('user-tenant')).toHaveTextContent('acme')
    expect(screen.getByTestId('nav-link-admin')).toBeInTheDocument()
    const toggleBtn = screen.getByTestId('btn-theme-toggle')
    expect(toggleBtn).toHaveTextContent('Dim')
    fireEvent.click(toggleBtn)
    expect(toggleBtn).toHaveTextContent('Light')
  })
})
