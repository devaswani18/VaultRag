import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AuthContext } from '../../auth'
import { LoginPage } from '../LoginPage'
import { AuthContextType } from '../../auth/types'

describe('LoginPage Form Validation', () => {
  let mockLogin: any
  let mockSignUp: any
  let mockResendCode: any
  let mockForgotPassword: any
  let mockConfirmForgotPassword: any

  beforeEach(() => {
    mockLogin = vi.fn()
    mockSignUp = vi.fn()
    mockResendCode = vi.fn()
    mockForgotPassword = vi.fn()
    mockConfirmForgotPassword = vi.fn()
  })

  const renderLoginPage = (contextOverrides: Partial<AuthContextType> = {}) => {
    const mockContext: AuthContextType = {
      user: null,
      idToken: null,
      isLoading: false,
      login: mockLogin,
      signUp: mockSignUp,
      confirmSignUp: vi.fn(),
      resendCode: mockResendCode,
      forgotPassword: mockForgotPassword,
      confirmForgotPassword: mockConfirmForgotPassword,
      logout: vi.fn(),
      getIdToken: () => null,
      ...contextOverrides,
    }

    return render(
      <AuthContext.Provider value={mockContext}>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </AuthContext.Provider>
    )
  }

  it('renders login fields and submit button', () => {
    renderLoginPage()
    expect(screen.getByTestId('input-email')).toBeInTheDocument()
    expect(screen.getByTestId('input-password')).toBeInTheDocument()
    expect(screen.getByTestId('btn-login-submit')).toBeInTheDocument()
  })

  it('shows validation error when email is empty', async () => {
    renderLoginPage()
    fireEvent.click(screen.getByTestId('btn-login-submit'))

    expect(await screen.findByTestId('error-email')).toHaveTextContent('Email is required')
    expect(mockLogin).not.toHaveBeenCalled()
  })

  it('shows validation error when email format is invalid', async () => {
    renderLoginPage()
    fireEvent.change(screen.getByTestId('input-email'), { target: { value: 'not-an-email' } })
    fireEvent.change(screen.getByTestId('input-password'), { target: { value: 'validPassword123' } })
    fireEvent.click(screen.getByTestId('btn-login-submit'))

    expect(await screen.findByTestId('error-email')).toHaveTextContent('Please enter a valid email address')
    expect(mockLogin).not.toHaveBeenCalled()
  })

  it('shows validation error when password is empty or too short', async () => {
    renderLoginPage()
    fireEvent.change(screen.getByTestId('input-email'), { target: { value: 'admin@acme.com' } })
    fireEvent.change(screen.getByTestId('input-password'), { target: { value: '123' } })
    fireEvent.click(screen.getByTestId('btn-login-submit'))

    expect(await screen.findByTestId('error-password')).toHaveTextContent('Password must be at least 6 characters')
    expect(mockLogin).not.toHaveBeenCalled()
  })

  it('submits successfully when form is valid', async () => {
    mockLogin.mockResolvedValueOnce(undefined)
    renderLoginPage()

    fireEvent.change(screen.getByTestId('input-email'), { target: { value: 'admin@acme.com' } })
    fireEvent.change(screen.getByTestId('input-password'), { target: { value: 'SecurePass123' } })
    fireEvent.click(screen.getByTestId('btn-login-submit'))

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith('admin@acme.com', 'SecurePass123')
    })
  })

  it('displays error banner when authentication fails', async () => {
    mockLogin.mockRejectedValueOnce(new Error('Incorrect username or password.'))
    renderLoginPage()

    fireEvent.change(screen.getByTestId('input-email'), { target: { value: 'admin@acme.com' } })
    fireEvent.change(screen.getByTestId('input-password'), { target: { value: 'WrongPassword' } })
    fireEvent.click(screen.getByTestId('btn-login-submit'))

    const errorBanner = await screen.findByTestId('login-error-banner')
    expect(errorBanner).toHaveTextContent('Incorrect username or password.')
  })

  it('signs up, displays welcome email confirmation banner, and confirms code', async () => {
    mockSignUp.mockResolvedValueOnce({ userConfirmed: false })
    renderLoginPage()

    fireEvent.click(screen.getByTestId('tab-signup'))
    fireEvent.change(screen.getByTestId('input-signup-email'), {
      target: { value: 'newuser@acme.com' },
    })
    fireEvent.change(screen.getByTestId('input-signup-tenant'), {
      target: { value: 'acme' },
    })
    fireEvent.change(screen.getByTestId('input-signup-password'), {
      target: { value: 'StrongPass@2026!' },
    })

    expect(screen.getByTestId('password-checklist')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('btn-signup-submit'))

    const banner = await screen.findByTestId('success-banner')
    expect(banner).toHaveTextContent('Welcome to VaultRAG')
    expect(banner).toHaveTextContent('newuser@acme.com')
    expect(screen.getByTestId('input-confirm-code')).toBeInTheDocument()
    expect(screen.getByTestId('btn-resend-code')).toBeInTheDocument()
  })

  it('supports forgot password and reset confirmation workflow', async () => {
    mockForgotPassword.mockResolvedValueOnce(undefined)
    mockConfirmForgotPassword.mockResolvedValueOnce(undefined)
    renderLoginPage()

    fireEvent.click(screen.getByTestId('btn-forgot-password-link'))
    fireEvent.change(screen.getByTestId('input-forgot-email'), {
      target: { value: 'admin@acme.com' },
    })
    fireEvent.click(screen.getByTestId('btn-forgot-submit'))

    expect(await screen.findByTestId('input-reset-code')).toBeInTheDocument()
    expect(mockForgotPassword).toHaveBeenCalledWith('admin@acme.com')

    fireEvent.change(screen.getByTestId('input-reset-code'), {
      target: { value: '123456' },
    })
    fireEvent.change(screen.getByTestId('input-reset-password'), {
      target: { value: 'NewStrongPass@2026!' },
    })
    fireEvent.click(screen.getByTestId('btn-reset-confirm-submit'))

    await waitFor(() => {
      expect(mockConfirmForgotPassword).toHaveBeenCalledWith(
        'admin@acme.com',
        '123456',
        'NewStrongPass@2026!'
      )
    })
    expect(await screen.findByTestId('success-banner')).toHaveTextContent('Password updated successfully')
  })
})
