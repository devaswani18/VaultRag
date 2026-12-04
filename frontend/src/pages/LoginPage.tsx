import React, { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import {
  Shield,
  Lock,
  UserPlus,
  CheckCircle2,
  KeyRound,
  Mail,
  Eye,
  EyeOff,
  ArrowLeft,
  RefreshCw,
  Building2,
  Sun,
  Moon,
} from 'lucide-react'
import { IconTile } from '../ui/IconTile'
import { GuardChainIllustration } from '../ui/Illustrations'
import { useTheme } from '../ui/useTheme'

type AuthMode = 'signin' | 'signup' | 'confirm' | 'forgot' | 'reset-confirm'

function getPasswordChecks(pw: string) {
  return [
    { label: 'At least 12 characters', met: pw.length >= 12 },
    { label: 'Uppercase letter (A-Z)', met: /[A-Z]/.test(pw) },
    { label: 'Lowercase letter (a-z)', met: /[a-z]/.test(pw) },
    { label: 'Number (0-9)', met: /[0-9]/.test(pw) },
    { label: 'Special symbol (!@#$...)', met: /[^A-Za-z0-9]/.test(pw) },
  ]
}

export const LoginPage: React.FC = () => {
  const {
    user,
    login,
    signUp,
    confirmSignUp,
    resendCode,
    forgotPassword,
    confirmForgotPassword,
  } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [mode, setMode] = useState<AuthMode>('signin')

  // Form fields
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [tenantId, setTenantId] = useState('acme')
  const [confirmationCode, setConfirmationCode] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  // Resend cooldown timer
  const [resendCooldown, setResendCooldown] = useState(0)

  // Error & Status states
  const [emailError, setEmailError] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [authError, setAuthError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const { theme, toggleTheme } = useTheme()

  useEffect(() => {
    document.title = mode === 'signup' ? 'Create Account — VaultRAG' : 'Sign In — VaultRAG'
  }, [mode])

  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000)
    return () => clearTimeout(timer)
  }, [resendCooldown])

  // Redirect if already authenticated
  if (user) {
    const from = (location.state as { from?: { pathname?: string } })?.from?.pathname || '/chat'
    return <Navigate to={from} replace />
  }

  const switchMode = (nextMode: AuthMode, keepMessages = false) => {
    setMode(nextMode)
    setEmailError(null)
    setPasswordError(null)
    if (!keepMessages) {
      setAuthError(null)
      setSuccessMsg(null)
    }
  }

  const validate = (): boolean => {
    let valid = true
    setEmailError(null)
    setPasswordError(null)
    setAuthError(null)

    const trimmedEmail = email.trim()
    if (!trimmedEmail) {
      setEmailError('Email is required')
      valid = false
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setEmailError('Please enter a valid email address')
      valid = false
    }

    if (mode === 'signin' || mode === 'signup' || mode === 'reset-confirm') {
      if (!password) {
        setPasswordError('Password is required')
        valid = false
      } else if (mode === 'signup' || mode === 'reset-confirm') {
        const checks = getPasswordChecks(password)
        if (checks.some((c) => !c.met)) {
          setPasswordError(
            'Password must be at least 12 characters with uppercase, lowercase, number, and symbol'
          )
          valid = false
        }
      } else if (password.length < 6) {
        setPasswordError('Password must be at least 6 characters')
        valid = false
      }
    }

    return valid
  }

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setIsSubmitting(true)
    setAuthError(null)

    try {
      await login(email.trim(), password)
      const from = (location.state as { from?: { pathname?: string } })?.from?.pathname || '/chat'
      navigate(from, { replace: true })
    } catch (err: any) {
      const msg = err?.message || 'Authentication failed. Please check your credentials.'
      setAuthError(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setIsSubmitting(true)
    setAuthError(null)
    setSuccessMsg(null)

    try {
      const res = await signUp(email.trim(), password, tenantId.trim().toLowerCase() || 'acme')
      if (res.userConfirmed) {
        setSuccessMsg('Account created successfully! You can now sign in.')
        switchMode('signin', true)
      } else {
        setSuccessMsg(
          `Welcome to VaultRAG! We sent a verification email with your 6-digit code to ${email.trim()}.`
        )
        setResendCooldown(30)
        switchMode('confirm', true)
      }
    } catch (err: any) {
      setAuthError(err?.message || 'Registration failed. Check password complexity.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleConfirmSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!confirmationCode.trim()) {
      setAuthError('Please enter the confirmation code sent to your email')
      return
    }

    setIsSubmitting(true)
    setAuthError(null)

    try {
      await confirmSignUp(email.trim(), confirmationCode.trim())
      setConfirmationCode('')
      setSuccessMsg('Email verified! Your VaultRAG account is ready — please sign in.')
      switchMode('signin', true)
    } catch (err: any) {
      setAuthError(err?.message || 'Failed to confirm account. Check the verification code.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleResendCode = async () => {
    if (!resendCode || !email.trim() || resendCooldown > 0) return
    setIsSubmitting(true)
    setAuthError(null)
    try {
      await resendCode(email.trim())
      setResendCooldown(30)
      setSuccessMsg(`A fresh VaultRAG verification email was sent to ${email.trim()}.`)
    } catch (err: any) {
      setAuthError(err?.message || 'Could not resend verification code.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate() || !forgotPassword) return
    setIsSubmitting(true)
    setAuthError(null)
    setSuccessMsg(null)
    try {
      await forgotPassword(email.trim())
      setPassword('')
      setSuccessMsg(
        `Password reset email sent to ${email.trim()}. Enter the verification code and a new password.`
      )
      switchMode('reset-confirm', true)
    } catch (err: any) {
      setAuthError(err?.message || 'Unable to initiate password recovery.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleResetConfirmSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!confirmationCode.trim()) {
      setAuthError('Please enter the password reset code from your email')
      return
    }
    if (!validate() || !confirmForgotPassword) return

    setIsSubmitting(true)
    setAuthError(null)
    try {
      await confirmForgotPassword(email.trim(), confirmationCode.trim(), password)
      setConfirmationCode('')
      setPassword('')
      setSuccessMsg('Password updated successfully! Sign in with your new password.')
      switchMode('signin', true)
    } catch (err: any) {
      setAuthError(err?.message || 'Failed to reset password. Check your code and try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const fillDemoAccount = (demoEmail: string) => {
    setEmail(demoEmail)
    setPassword('VaultRag@2026!')
    setEmailError(null)
    setPasswordError(null)
    setAuthError(null)
  }

  const headerText = {
    signin: {
      title: 'Welcome back',
      subtitle: 'Sign in to your workspace',
    },
    signup: {
      title: 'Create Account',
      subtitle: 'Set up your workspace login',
    },
    confirm: {
      title: 'Verify Your Email',
      subtitle: 'Enter the 6-digit code sent to your inbox',
    },
    forgot: {
      title: 'Reset Password',
      subtitle: 'Enter your email for a recovery code',
    },
    'reset-confirm': {
      title: 'Set New Password',
      subtitle: 'Enter your recovery code and choose a new password',
    },
  }[mode]

  const passwordChecks = getPasswordChecks(password)

  return (
    <div className="login-page-wrapper">
      <div className="login-split-shell">
        {/* Left Clean Visual Canvas — no promotional paragraphs or footer clutter */}
        <aside className="login-brand-panel" aria-label="VaultRAG Security Guard Chain">
          <div className="login-brand-logo-row">
            <IconTile icon={Shield} hue="blue" size={20} boxSize={40} />
            <span className="login-brand-name">VaultRAG</span>
          </div>

          <div className="login-visual-center">
            <GuardChainIllustration />
          </div>
        </aside>

        {/* Right Interactive Auth Canvas */}
        <main className="login-auth-pane">
          <div className="login-top-controls">
            <Link to="/" className="link-inline-btn" data-testid="link-back-start">
              <ArrowLeft size={15} />
              <span>Overview</span>
            </Link>
            <button
              type="button"
              className="btn-theme-toggle"
              onClick={toggleTheme}
              data-testid="btn-theme-toggle"
              aria-label={theme === 'light' ? 'Switch to dim theme' : 'Switch to light theme'}
            >
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
              <span>{theme === 'light' ? 'Dim' : 'Light'}</span>
            </button>
          </div>

          <div className="login-card">
            <div className="login-header">
              <div className="login-mobile-badge">
                <IconTile icon={Shield} hue="blue" size={20} boxSize={40} />
              </div>
              <h1>{headerText.title}</h1>
              <p>{headerText.subtitle}</p>
            </div>

          {/* Tab switcher for Sign In / Sign Up */}
          {(mode === 'signin' || mode === 'signup') && (
            <div className="login-mode-tabs">
              <button
                type="button"
                className={`login-mode-tab ${mode === 'signin' ? 'active' : ''}`}
                onClick={() => switchMode('signin')}
                data-testid="tab-signin"
              >
                Sign In
              </button>
              <button
                type="button"
                className={`login-mode-tab ${mode === 'signup' ? 'active' : ''}`}
                onClick={() => switchMode('signup')}
                data-testid="tab-signup"
              >
                Sign Up
              </button>
            </div>
          )}

          {authError && (
            <div className="error-banner" role="alert" data-testid="login-error-banner">
              {authError}
            </div>
          )}

          {successMsg && (
            <div className="success-banner" role="status" data-testid="success-banner">
              <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Quick Demo Accounts Helper (Sign In only) */}
          {mode === 'signin' && (
            <div className="demo-accounts-box">
              <div className="demo-accounts-title">
                <KeyRound size={13} color="var(--accent-primary-hover)" />
                <span>Quick Demo Accounts (VaultRag@2026!)</span>
              </div>
              <div className="demo-accounts-pills">
                <button
                  type="button"
                  className="demo-pill-btn demo-pill-emerald"
                  onClick={() => fillDemoAccount('admin@acme.example.com')}
                  data-testid="fill-acme-admin"
                >
                  Acme Admin
                </button>
                <button
                  type="button"
                  className="demo-pill-btn demo-pill-cyan"
                  onClick={() => fillDemoAccount('employee@acme.example.com')}
                  data-testid="fill-acme-employee"
                >
                  Acme Employee
                </button>
                <button
                  type="button"
                  className="demo-pill-btn demo-pill-violet"
                  onClick={() => fillDemoAccount('admin@globex.example.com')}
                  data-testid="fill-globex-admin"
                >
                  Globex Admin
                </button>
              </div>
            </div>
          )}

          {/* Form: Sign In */}
          {mode === 'signin' && (
            <form onSubmit={handleSignInSubmit} noValidate>
              <div className="form-group">
                <label htmlFor="login-email">Email Address</label>
                <input
                  id="login-email"
                  type="email"
                  className="form-input"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    if (emailError) setEmailError(null)
                  }}
                  disabled={isSubmitting}
                  autoComplete="email"
                  data-testid="input-email"
                />
                {emailError && (
                  <p className="field-error" data-testid="error-email">
                    {emailError}
                  </p>
                )}
              </div>

              <div className="form-group">
                <div className="form-label-row">
                  <label htmlFor="login-password">Password</label>
                  <button
                    type="button"
                    className="link-inline-btn"
                    onClick={() => switchMode('forgot')}
                    data-testid="btn-forgot-password-link"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="password-input-wrap">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    className="form-input"
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value)
                      if (passwordError) setPasswordError(null)
                    }}
                    disabled={isSubmitting}
                    autoComplete="current-password"
                    data-testid="input-password"
                  />
                  <button
                    type="button"
                    className="password-eye-btn"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {passwordError && (
                  <p className="field-error" data-testid="error-password">
                    {passwordError}
                  </p>
                )}
              </div>

              <button
                type="submit"
                className="btn-primary"
                disabled={isSubmitting}
                data-testid="btn-login-submit"
              >
                {isSubmitting ? (
                  <>
                    <span className="spinner" />
                    <span>Authenticating...</span>
                  </>
                ) : (
                  <>
                    <Lock size={16} />
                    <span>Sign In</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* Form: Sign Up */}
          {mode === 'signup' && (
            <form onSubmit={handleSignUpSubmit} noValidate>
              <div className="signup-two-col">
                <div className="form-group">
                  <label htmlFor="signup-email">
                    <Mail size={13} className="label-icon" />
                    Work Email
                  </label>
                  <input
                    id="signup-email"
                    type="email"
                    className="form-input"
                    placeholder="name@company.com"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value)
                      if (emailError) setEmailError(null)
                    }}
                    disabled={isSubmitting}
                    autoComplete="email"
                    data-testid="input-signup-email"
                  />
                  {emailError && <p className="field-error">{emailError}</p>}
                </div>

                <div className="form-group">
                  <label htmlFor="signup-tenant">
                    <Building2 size={13} className="label-icon" />
                    Workspace ID
                  </label>
                  <input
                    id="signup-tenant"
                    type="text"
                    className="form-input"
                    placeholder="e.g. acme or globex"
                    value={tenantId}
                    onChange={(e) => setTenantId(e.target.value)}
                    disabled={isSubmitting}
                    data-testid="input-signup-tenant"
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="signup-password">Password</label>
                <div className="password-input-wrap">
                  <input
                    id="signup-password"
                    type={showPassword ? 'text' : 'password'}
                    className="form-input"
                    placeholder="Min 12 chars: uppercase, digit, symbol"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value)
                      if (passwordError) setPasswordError(null)
                    }}
                    disabled={isSubmitting}
                    autoComplete="new-password"
                    data-testid="input-signup-password"
                  />
                  <button
                    type="button"
                    className="password-eye-btn"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {passwordError && <p className="field-error">{passwordError}</p>}

                {/* Compact Live Password Strength Checklist */}
                {password.length > 0 && (
                  <div className="password-checklist" data-testid="password-checklist">
                    {passwordChecks.map((check) => (
                      <span
                        key={check.label}
                        className={`password-check-item ${check.met ? 'met' : ''}`}
                      >
                        <CheckCircle2 size={12} />
                        <span>{check.label}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="btn-primary btn-signup-accent"
                disabled={isSubmitting}
                data-testid="btn-signup-submit"
              >
                {isSubmitting ? (
                  <>
                    <span className="spinner" />
                    <span>Creating Account...</span>
                  </>
                ) : (
                  <>
                    <UserPlus size={16} />
                    <span>Create Account</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* Form: Confirm Account */}
          {mode === 'confirm' && (
            <form onSubmit={handleConfirmSubmit} noValidate>
              <div className="form-group">
                <label htmlFor="confirm-code">6-Digit Verification Code</label>
                <input
                  id="confirm-code"
                  type="text"
                  className="form-input"
                  placeholder="Enter 6-digit code from your email"
                  value={confirmationCode}
                  onChange={(e) => setConfirmationCode(e.target.value)}
                  disabled={isSubmitting}
                  data-testid="input-confirm-code"
                />
              </div>

              <button
                type="submit"
                className="btn-primary"
                disabled={isSubmitting}
                data-testid="btn-confirm-submit"
              >
                {isSubmitting ? (
                  <>
                    <span className="spinner" />
                    <span>Verifying...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={16} />
                    <span>Verify Email &amp; Continue</span>
                  </>
                )}
              </button>

              <div className="auth-secondary-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleResendCode}
                  disabled={isSubmitting || resendCooldown > 0}
                  data-testid="btn-resend-code"
                >
                  <RefreshCw size={14} />
                  <span>
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Code'}
                  </span>
                </button>
                <button
                  type="button"
                  className="link-inline-btn"
                  onClick={() => switchMode('signin')}
                >
                  <ArrowLeft size={14} />
                  <span>Back to Sign In</span>
                </button>
              </div>
            </form>
          )}

          {/* Form: Forgot Password (Step 1) */}
          {mode === 'forgot' && (
            <form onSubmit={handleForgotSubmit} noValidate>
              <div className="form-group">
                <label htmlFor="forgot-email">Registered Email Address</label>
                <input
                  id="forgot-email"
                  type="email"
                  className="form-input"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    if (emailError) setEmailError(null)
                  }}
                  disabled={isSubmitting}
                  autoComplete="email"
                  data-testid="input-forgot-email"
                />
                {emailError && <p className="field-error">{emailError}</p>}
              </div>

              <button
                type="submit"
                className="btn-primary"
                disabled={isSubmitting}
                data-testid="btn-forgot-submit"
              >
                {isSubmitting ? (
                  <>
                    <span className="spinner" />
                    <span>Sending Recovery Email...</span>
                  </>
                ) : (
                  <>
                    <Mail size={16} />
                    <span>Send Reset Code</span>
                  </>
                )}
              </button>

              <div className="auth-secondary-actions">
                <button
                  type="button"
                  className="link-inline-btn"
                  onClick={() => switchMode('signin')}
                  data-testid="btn-back-to-signin"
                >
                  <ArrowLeft size={14} />
                  <span>Back to Sign In</span>
                </button>
              </div>
            </form>
          )}

          {/* Form: Confirm Password Reset (Step 2) */}
          {mode === 'reset-confirm' && (
            <form onSubmit={handleResetConfirmSubmit} noValidate>
              <div className="form-group">
                <label htmlFor="reset-code">Recovery Code</label>
                <input
                  id="reset-code"
                  type="text"
                  className="form-input"
                  placeholder="6-digit code from your email"
                  value={confirmationCode}
                  onChange={(e) => setConfirmationCode(e.target.value)}
                  disabled={isSubmitting}
                  data-testid="input-reset-code"
                />
              </div>

              <div className="form-group">
                <label htmlFor="reset-new-password">New Password</label>
                <div className="password-input-wrap">
                  <input
                    id="reset-new-password"
                    type={showPassword ? 'text' : 'password'}
                    className="form-input"
                    placeholder="Min 12 chars: uppercase, digit, symbol"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value)
                      if (passwordError) setPasswordError(null)
                    }}
                    disabled={isSubmitting}
                    autoComplete="new-password"
                    data-testid="input-reset-password"
                  />
                  <button
                    type="button"
                    className="password-eye-btn"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {passwordError && <p className="field-error">{passwordError}</p>}

                {password.length > 0 && (
                  <div className="password-checklist">
                    {passwordChecks.map((check) => (
                      <span
                        key={check.label}
                        className={`password-check-item ${check.met ? 'met' : ''}`}
                      >
                        <CheckCircle2 size={12} />
                        <span>{check.label}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="btn-primary"
                disabled={isSubmitting}
                data-testid="btn-reset-confirm-submit"
              >
                {isSubmitting ? (
                  <>
                    <span className="spinner" />
                    <span>Updating Password...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={16} />
                    <span>Update Password</span>
                  </>
                )}
              </button>

              <div className="auth-secondary-actions">
                <button
                  type="button"
                  className="link-inline-btn"
                  onClick={() => switchMode('signin')}
                >
                  <ArrowLeft size={14} />
                  <span>Back to Sign In</span>
                </button>
              </div>
            </form>
          )}
          </div>
        </main>
      </div>
    </div>
  )
}
