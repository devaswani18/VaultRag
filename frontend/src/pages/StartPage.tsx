import React, { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import {
  Shield,
  MessageSquare,
  Files,
  ShieldCheck,
  EyeOff,
  ScrollText,
  Lock,
  CheckCircle2,
  Sun,
  Moon,
  ArrowRight,
  Info,
} from 'lucide-react'
import { useAuth } from '../auth'
import { IconTile, HueName } from '../ui/IconTile'
import { GuardChainIllustration } from '../ui/Illustrations'
import { useTheme } from '../ui/useTheme'

interface FeatureItem {
  title: string
  description: string
  mapping: string
  hue: HueName
  icon: typeof MessageSquare
}

const FEATURES: FeatureItem[] = [
  {
    title: 'Scoped Document Chat',
    description:
      'Ask in English, Hindi, or Hinglish via text or voice with hybrid semantic and keyword retrieval.',
    mapping: '/chat · query_service.py',
    hue: 'blue',
    icon: MessageSquare,
  },
  {
    title: 'OCR & Zero-Trust Ingestion',
    description:
      'Extract text from PDFs, Office files, and scanned images before indexing inside tenant vector scopes.',
    mapping: '/documents · gemini.py',
    hue: 'aqua',
    icon: Files,
  },
  {
    title: 'Faithfulness & Grounding Proof',
    description:
      'Inspect per-answer faithfulness scores, exact source snippets, or safe abstention when evidence is missing.',
    mapping: '/chat · faithfulness.py',
    hue: 'green',
    icon: ShieldCheck,
  },
  {
    title: 'Sensitive-Data Redaction',
    description:
      'Pattern-based screening masks emails, phone numbers, PAN, and Aadhaar identifiers per tenant policy.',
    mapping: 'pii_guard.py',
    hue: 'sunshine',
    icon: EyeOff,
  },
  {
    title: 'Hash-Chained Audit Ledger',
    description:
      'Trace document uploads, queries, and erasure actions across SHA-256 linked audit sequence entries.',
    mapping: '/admin · AuditTab',
    hue: 'pink',
    icon: ScrollText,
  },
  {
    title: 'Continuous Isolation Checks',
    description:
      'Run canary matrix probes across tenant, role, and private scopes to spot access regressions quickly.',
    mapping: '/admin · AssuranceTab',
    hue: 'coral',
    icon: Lock,
  },
]

const PII_SAMPLES = [
  'Contact Priya at priya.sharma@acme.example.com or +91 9876543210.',
  'Billing tax PAN is ABCPB1234F and card ends cleanly without leak.',
  'Customer Aadhaar reference 1234 5678 9012 requires masking.',
]

function maskSampleLocal(raw: string): string {
  return raw
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[EMAIL_REDACTED]')
    .replace(/(?:\+91[\s-]?)?[6-9]\d{9}\b/g, '[IN_MOBILE_REDACTED]')
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/g, '[IN_PAN_REDACTED]')
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[IN_AADHAAR_REDACTED]')
}

type DemoRole = 'admin' | 'manager' | 'employee' | 'intern'

const SAMPLE_DOCS = [
  { id: 'handbook', name: 'Employee Handbook', scope: 'Tenant-wide', roles: ['admin', 'manager', 'employee', 'intern'] },
  { id: 'compensation', name: 'Manager Compensation Guide', scope: 'Role-restricted', roles: ['admin', 'manager'] },
  { id: 'audit-draft', name: 'Private Owner Draft', scope: 'Owner-only', roles: ['admin'] },
]

export const StartPage: React.FC = () => {
  const { user, isLoading } = useAuth()
  const { theme, toggleTheme } = useTheme()

  const [piiInput, setPiiInput] = useState<string>(PII_SAMPLES[0])
  const [selectedRole, setSelectedRole] = useState<DemoRole>('employee')

  useEffect(() => {
    document.title = 'VaultRAG — Grounded Enterprise Document Q&A'
  }, [])

  if (isLoading) {
    return (
      <div className="auth-loading-screen" role="status" aria-live="polite">
        <div className="spinner spinner-dark" />
        <p>Checking session...</p>
      </div>
    )
  }

  if (user) {
    return <Navigate to="/chat" replace />
  }

  return (
    <div className="start-page" data-testid="start-page">
      <a href="#start-main" className="skip-link">
        Skip to main content
      </a>

      {/* Public Top Navigation */}
      <header className="start-navbar">
        <div className="start-navbar-inner">
          <Link to="/" className="header-brand">
            <IconTile icon={Shield} hue="blue" size={18} boxSize={36} />
            <span className="brand-wordmark">VaultRAG</span>
          </Link>

          <nav className="start-nav-actions" aria-label="Landing Navigation">
            <a href="#features" className="start-nav-link">
              Features
            </a>
            <a href="#interactive-preview" className="start-nav-link">
              Interactive Preview
            </a>
            <button
              type="button"
              className="btn-theme-toggle"
              onClick={toggleTheme}
              data-testid="btn-theme-toggle"
              aria-label={theme === 'light' ? 'Switch to dim theme' : 'Switch to light theme'}
            >
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
              <span className="theme-toggle-label">{theme === 'light' ? 'Dim' : 'Light'}</span>
            </button>
            <Link to="/login" className="btn-primary start-signin-btn" data-testid="link-start-signin">
              <span>Sign In</span>
              <ArrowRight size={15} />
            </Link>
          </nav>
        </div>
      </header>

      <main id="start-main" className="start-main">
        {/* Bright Colorful Hero Section */}
        <section className="start-hero-section">
          <div className="start-hero-grid">
            <div className="start-hero-copy">
              <span className="badge badge-blue start-hero-pill">
                Multi-Tenant Document Intelligence
              </span>
              <h1>Ask your company documents with clear citations and role-based guardrails.</h1>
              <p>
                Search authorized PDFs, images, and policy files in English, Hindi, or Hinglish—with
                sensitive-data masking, faithfulness scores, and tamper-evident audit logs.
              </p>
              <div className="start-hero-cta-row">
                <Link to="/login" className="btn-primary" data-testid="hero-btn-signin">
                  <span>Open Workspace</span>
                  <ArrowRight size={16} />
                </Link>
                <a href="#interactive-preview" className="btn-secondary">
                  Try Local Preview
                </a>
              </div>
            </div>

            <div className="start-hero-visual">
              <div className="start-hero-visual-frame">
                <GuardChainIllustration />
              </div>
            </div>
          </div>
        </section>

        {/* Colorful Capabilities Grid mapped to existing routes/modules */}
        <section id="features" className="start-section">
          <div className="start-section-head">
            <h2>Built around real workspace controls</h2>
            <p>Every capability below connects directly to an active route or verification module.</p>
          </div>

          <div className="start-features-grid">
            {FEATURES.map((feat) => (
              <article
                key={feat.title}
                className={`start-feature-card kpi-hue-${feat.hue}`}
                data-testid={`start-feature-${feat.hue}`}
              >
                <div className="start-feature-top">
                  <IconTile icon={feat.icon} hue={feat.hue} size={18} boxSize={40} />
                  <code className="start-module-tag">{feat.mapping}</code>
                </div>
                <h3>{feat.title}</h3>
                <p>{feat.description}</p>
              </article>
            ))}
          </div>
        </section>

        {/* 2 Local-Only Interactive Explainers (Zero network requests) */}
        <section id="interactive-preview" className="start-section">
          <div className="start-section-head">
            <h2>See how the safeguards work</h2>
            <p>Both interactive previews run locally inside your browser using sample data.</p>
          </div>

          <div className="start-explainers-grid">
            {/* Explainer 1: Local Sensitive-Data Masking */}
            <div className="start-explainer-card kpi-hue-sunshine" data-testid="explainer-pii">
              <div className="start-explainer-header">
                <IconTile icon={EyeOff} hue="sunshine" size={18} boxSize={38} />
                <div>
                  <h3>Sensitive-Data Masking Preview</h3>
                  <span className="badge badge-warning">Simulated local preview</span>
                </div>
              </div>

              <div className="start-sample-row">
                {PII_SAMPLES.map((sample, idx) => (
                  <button
                    key={sample}
                    type="button"
                    className={`demo-pill-btn ${piiInput === sample ? 'active-sample' : ''}`}
                    onClick={() => setPiiInput(sample)}
                  >
                    Sample {idx + 1}
                  </button>
                ))}
              </div>

              <label htmlFor="local-pii-input" className="form-label" style={{ marginTop: '0.75rem' }}>
                Test text (never leaves your browser):
              </label>
              <input
                id="local-pii-input"
                type="text"
                className="form-input"
                value={piiInput}
                onChange={(e) => setPiiInput(e.target.value)}
                data-testid="input-local-pii"
              />

              <div className="start-mask-output" data-testid="output-local-pii">
                <span className="start-output-label">Masked output:</span>
                <p>{maskSampleLocal(piiInput)}</p>
              </div>
            </div>

            {/* Explainer 2: Local Role-Based Access */}
            <div className="start-explainer-card kpi-hue-green" data-testid="explainer-acl">
              <div className="start-explainer-header">
                <IconTile icon={Lock} hue="green" size={18} boxSize={38} />
                <div>
                  <h3>Role Access Scope Preview</h3>
                  <span className="badge badge-success">Simulated local preview</span>
                </div>
              </div>

              <p className="start-explainer-sub">Select a workspace role to see which sample files are retrieved:</p>
              <div className="start-role-selector" role="group" aria-label="Sample Roles">
                {(['admin', 'manager', 'employee', 'intern'] as DemoRole[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={`demo-pill-btn ${selectedRole === r ? 'demo-pill-emerald active-role' : ''}`}
                    onClick={() => setSelectedRole(r)}
                    data-testid={`btn-preview-role-${r}`}
                  >
                    {r.toUpperCase()}
                  </button>
                ))}
              </div>

              <ul className="start-acl-list">
                {SAMPLE_DOCS.map((doc) => {
                  const allowed = doc.roles.includes(selectedRole)
                  return (
                    <li
                      key={doc.id}
                      className={`start-acl-row ${allowed ? 'allowed' : 'blocked'}`}
                      data-testid={`preview-doc-${doc.id}`}
                    >
                      <div>
                        <strong>{doc.name}</strong>
                        <span>{doc.scope}</span>
                      </div>
                      <span className={`badge ${allowed ? 'badge-success' : 'badge-neutral'}`}>
                        {allowed ? (
                          <>
                            <CheckCircle2 size={12} />
                            Allowed
                          </>
                        ) : (
                          <>
                            <Shield size={12} />
                            Blocked
                          </>
                        )}
                      </span>
                    </li>
                  )
                })}
              </ul>
            </div>
          </div>
        </section>

        {/* Honest Transparency Card */}
        <section className="start-section">
          <div className="start-transparency-card" data-testid="transparency-card">
            <IconTile icon={Info} hue="aqua" size={20} boxSize={42} />
            <div>
              <h3>How safeguards are applied</h3>
              <p>
                Authentication uses AWS Cognito tokens held in memory, document chunks are filtered by
                tenant and role metadata, and PII masking relies on configurable regex rules plus grounded
                generation checks. No external security certification is claimed.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
