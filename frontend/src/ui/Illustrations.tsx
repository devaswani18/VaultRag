import React from 'react'

/**
 * Rich, pure-visual abstract SaaS workspace illustration for the Auth canvas.
 * Zero prose/buzzword text — purely geometric UI cards, colorful document tiles,
 * audio wave bars, and verification shield geometry.
 */
export const GuardChainIllustration: React.FC = () => (
  <svg
    className="guard-chain-svg"
    viewBox="0 0 460 400"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    {/* Subtle translucent ambient circles */}
    <circle cx="230" cy="200" r="172" fill="#FFFFFF" fillOpacity="0.08" />
    <circle cx="230" cy="200" r="134" stroke="#FFFFFF" strokeOpacity="0.18" strokeWidth="1.5" strokeDasharray="6 8" />

    {/* Floating background decorative geometric accents */}
    <circle cx="72" cy="78" r="18" fill="#38BDF8" fillOpacity="0.32" />
    <circle cx="404" cy="96" r="14" fill="#FBBF24" fillOpacity="0.85" />
    <circle cx="84" cy="330" r="12" fill="#F472B6" fillOpacity="0.85" />
    <circle cx="388" cy="316" r="22" fill="#34D399" fillOpacity="0.35" />

    {/* Card 1 (Top): Stylized Query Prompt & Voice Waveform Bar */}
    <g className="gc-node">
      <rect x="64" y="48" width="332" height="72" rx="18" fill="#FFFFFF" fillOpacity="0.96" />
      <rect x="84" y="68" width="32" height="32" rx="10" fill="#2563EB" />
      <circle cx="100" cy="84" r="6" fill="#FFFFFF" />
      <rect x="130" y="72" width="142" height="10" rx="5" fill="#14213D" fillOpacity="0.82" />
      <rect x="130" y="88" width="94" height="7" rx="3.5" fill="#94A3B8" fillOpacity="0.65" />
      {/* Mini colorful soundwave bars */}
      <rect x="312" y="79" width="4" height="10" rx="2" fill="#2563EB" />
      <rect x="320" y="72" width="4" height="24" rx="2" fill="#0891B2" />
      <rect x="328" y="76" width="4" height="16" rx="2" fill="#059669" />
      <rect x="336" y="70" width="4" height="28" rx="2" fill="#DB2777" />
      <rect x="344" y="78" width="4" height="12" rx="2" fill="#F59E0B" />
      <rect x="358" y="68" width="24" height="32" rx="8" fill="#EBF1FE" />
      <path d="M366 80 L374 84 L366 88 Z" fill="#2563EB" />
    </g>

    {/* Connector lines down to document source tiles */}
    <path d="M160 120 V152" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="4 4" />
    <path d="M230 120 V152" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="4 4" />
    <path d="M300 120 V152" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="4 4" />

    {/* Middle Row: 3 Colored Authorized Document / Guard Cards */}
    <g>
      {/* Left Card: Aqua Doc */}
      <rect x="48" y="154" width="108" height="76" rx="16" fill="#FFFFFF" fillOpacity="0.95" />
      <rect x="64" y="170" width="28" height="28" rx="8" fill="#0E7490" />
      <line x1="72" y1="181" x2="84" y2="181" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="72" y1="187" x2="80" y2="187" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
      <rect x="100" y="175" width="42" height="7" rx="3.5" fill="#CBD5E1" />
      <rect x="100" y="187" width="30" height="6" rx="3" fill="#E2E8F0" />
      <rect x="64" y="208" width="76" height="8" rx="4" fill="#E6F7FA" />
      <rect x="64" y="208" width="48" height="8" rx="4" fill="#14B8D4" />

      {/* Center Card: Pink Identity / Role ACL */}
      <rect x="176" y="154" width="108" height="76" rx="16" fill="#FFFFFF" fillOpacity="0.95" />
      <rect x="192" y="170" width="28" height="28" rx="8" fill="#BE185D" />
      <circle cx="206" cy="180" r="4.5" fill="#FFFFFF" />
      <path d="M198 192 C198 187 214 187 214 192" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
      <rect x="228" y="175" width="42" height="7" rx="3.5" fill="#CBD5E1" />
      <rect x="228" y="187" width="26" height="6" rx="3" fill="#E2E8F0" />
      <rect x="192" y="208" width="76" height="8" rx="4" fill="#FCECF4" />
      <rect x="192" y="208" width="58" height="8" rx="4" fill="#DB2777" />

      {/* Right Card: Sunshine Caution / Filter */}
      <rect x="304" y="154" width="108" height="76" rx="16" fill="#FFFFFF" fillOpacity="0.95" />
      <rect x="320" y="170" width="28" height="28" rx="8" fill="#B45309" />
      <rect x="329" y="179" width="10" height="10" rx="2" fill="#FFFFFF" />
      <rect x="356" y="175" width="40" height="7" rx="3.5" fill="#CBD5E1" />
      <rect x="356" y="187" width="28" height="6" rx="3" fill="#E2E8F0" />
      <rect x="320" y="208" width="76" height="8" rx="4" fill="#FEF3D6" />
      <rect x="320" y="208" width="64" height="8" rx="4" fill="#F59E0B" />
    </g>

    {/* Converging Connectors to Bottom Verified Card */}
    <path d="M102 230 C102 254, 180 250, 200 268" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="2.5" strokeLinecap="round" />
    <path d="M230 230 V268" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="2.5" strokeLinecap="round" />
    <path d="M358 230 C358 254, 280 250, 260 268" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="2.5" strokeLinecap="round" />

    {/* Bottom Hero Card: Grounded Verified Output with Emerald Shield */}
    <g>
      <rect x="78" y="268" width="304" height="94" rx="20" fill="#FFFFFF" />
      {/* Green verified side ribbon */}
      <rect x="78" y="268" width="8" height="94" rx="4" fill="#059669" />

      {/* Shield badge */}
      <rect x="104" y="288" width="52" height="52" rx="16" fill="#047857" />
      <path
        d="M130 298 L145 304 V315 C145 324 138 331 130 334 C122 331 115 324 115 315 V304 L130 298 Z"
        fill="#FFFFFF"
      />
      <path d="M124 316 L128.5 320.5 L136.5 311.5" stroke="#047857" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />

      {/* Grounded lines */}
      <rect x="172" y="294" width="184" height="10" rx="5" fill="#14213D" fillOpacity="0.86" />
      <rect x="172" y="312" width="146" height="8" rx="4" fill="#64748B" fillOpacity="0.55" />

      {/* Trust meter bar */}
      <rect x="172" y="330" width="110" height="8" rx="4" fill="#E6F7F0" />
      <rect x="172" y="330" width="110" height="8" rx="4" fill="#059669" />

      {/* Mini colorful citation pills */}
      <rect x="294" y="328" width="30" height="12" rx="6" fill="#E6F7FA" />
      <rect x="328" y="328" width="28" height="12" rx="6" fill="#EBF1FE" />
    </g>
  </svg>
)

export const EmptyChatIllustration: React.FC = () => (
  <svg width="88" height="68" viewBox="0 0 88 68" fill="none" aria-hidden="true">
    <rect x="8" y="10" width="48" height="32" rx="12" fill="#EBF1FE" stroke="#2563EB" strokeWidth="2" />
    <rect x="18" y="21" width="26" height="4" rx="2" fill="#2563EB" />
    <rect x="18" y="29" width="16" height="4" rx="2" fill="#0891B2" />
    <rect x="34" y="28" width="46" height="30" rx="12" fill="#E6F7FA" stroke="#0891B2" strokeWidth="2" />
    <circle cx="48" cy="43" r="3" fill="#2563EB" />
    <circle cx="57" cy="43" r="3" fill="#0891B2" />
    <circle cx="66" cy="43" r="3" fill="#059669" />
  </svg>
)

export const EmptyDocsIllustration: React.FC = () => (
  <svg width="84" height="72" viewBox="0 0 84 72" fill="none" aria-hidden="true">
    <rect x="18" y="8" width="44" height="52" rx="10" fill="#EBF1FE" stroke="#B5C6E6" strokeWidth="2" />
    <rect x="24" y="14" width="44" height="50" rx="10" fill="#E6F7FA" stroke="#0891B2" strokeWidth="2" />
    <rect x="34" y="28" width="24" height="4" rx="2" fill="#0B6078" />
    <rect x="34" y="37" width="18" height="4" rx="2" fill="#0891B2" />
    <circle cx="64" cy="20" r="9" fill="#F59E0B" />
    <path d="M64 16V24M60 20H68" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
)

export const AllClearShieldIllustration: React.FC = () => (
  <svg width="72" height="72" viewBox="0 0 72 72" fill="none" aria-hidden="true">
    <circle cx="36" cy="36" r="32" fill="#E6F7F0" />
    <path
      d="M36 14 L54 21 V35 C54 46 46 54 36 58 C26 54 18 46 18 35 V21 L36 14 Z"
      fill="#059669"
    />
    <path d="M29 36 L34 41 L44 30" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

export const EmptyLedgerIllustration: React.FC = () => (
  <svg width="84" height="60" viewBox="0 0 84 60" fill="none" aria-hidden="true">
    <rect x="6" y="16" width="20" height="28" rx="6" fill="#EBF1FE" stroke="#2563EB" strokeWidth="2" />
    <rect x="32" y="16" width="20" height="28" rx="6" fill="#E6F7FA" stroke="#0891B2" strokeWidth="2" />
    <rect x="58" y="16" width="20" height="28" rx="6" fill="#E6F7F0" stroke="#059669" strokeWidth="2" />
    <line x1="26" y1="30" x2="32" y2="30" stroke="#435370" strokeWidth="2" />
    <line x1="52" y1="30" x2="58" y2="30" stroke="#435370" strokeWidth="2" />
  </svg>
)

export const UploadProgressRing: React.FC<{ progress: number }> = ({ progress }) => {
  const clamped = Math.max(0, Math.min(100, progress))
  const r = 18
  const c = 2 * Math.PI * r
  const offset = c - (clamped / 100) * c
  return (
    <div className="upload-ring-wrap" aria-label={`Uploading ${clamped}%`}>
      <svg width="46" height="46" viewBox="0 0 46 46">
        <circle cx="23" cy="23" r={r} fill="none" stroke="var(--border-subtle)" strokeWidth="4" />
        <circle
          cx="23"
          cy="23"
          r={r}
          fill="none"
          stroke="var(--hue-aqua-base)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          transform="rotate(-90 23 23)"
          style={{ transition: 'stroke-dashoffset 0.2s ease' }}
        />
      </svg>
      <span className="upload-ring-label">{clamped}%</span>
    </div>
  )
}

export const ConfettiBurst: React.FC<{ active: boolean }> = ({ active }) => {
  if (!active) return null
  return (
    <span className="confetti-burst" aria-hidden="true">
      <span className="confetti-dot c-blue" />
      <span className="confetti-dot c-aqua" />
      <span className="confetti-dot c-green" />
      <span className="confetti-dot c-sunshine" />
      <span className="confetti-dot c-pink" />
      <span className="confetti-dot c-coral" />
    </span>
  )
}
