import React from 'react'

/**
 * Minimal, pure-visual colorful geometric Guard Chain SVG illustration for Auth screens.
 * Contains zero redundant text clutter so the left canvas stays airy and scannable.
 */
export const GuardChainIllustration: React.FC = () => (
  <svg
    className="guard-chain-svg"
    viewBox="0 0 380 310"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    {/* Soft layered backdrop circles */}
    <circle cx="190" cy="155" r="132" fill="url(#gc-bg-glow)" />
    <circle cx="190" cy="155" r="108" stroke="#DCE5F5" strokeWidth="1.5" strokeDasharray="6 6" />
    <circle cx="190" cy="155" r="78" stroke="#BFD0EC" strokeWidth="1.25" />

    {/* Connecting flow arcs */}
    <path
      d="M78 106 C125 60, 175 60, 190 92"
      stroke="#2A5FE8"
      strokeWidth="3"
      strokeLinecap="round"
      strokeDasharray="6 6"
      className="gc-path gc-path-1"
    />
    <path
      d="M218 92 C255 68, 296 86, 304 134"
      stroke="#14B8D4"
      strokeWidth="3"
      strokeLinecap="round"
      strokeDasharray="6 6"
      className="gc-path gc-path-2"
    />
    <path
      d="M294 176 C272 224, 232 238, 196 226"
      stroke="#12A36F"
      strokeWidth="3"
      strokeLinecap="round"
      strokeDasharray="6 6"
      className="gc-path gc-path-3"
    />
    <path
      d="M164 224 C118 230, 82 200, 74 156"
      stroke="#E8478E"
      strokeWidth="3"
      strokeLinecap="round"
      strokeDasharray="6 6"
      className="gc-path gc-path-4"
    />

    {/* Center Shield Emblem */}
    <g className="gc-node gc-center">
      <rect x="148" y="114" width="84" height="84" rx="24" fill="#FFFFFF" stroke="#DCE5F5" strokeWidth="2" />
      <path
        d="M190 128 L215 138 V156 C215 171 204 182 190 186 C176 182 165 171 165 156 V138 L190 128 Z"
        fill="url(#gc-shield-grad)"
      />
      <path
        d="M181 156 L187.5 162.5 L200 149"
        stroke="#FFFFFF"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>

    {/* Node 1 (Top Left - Blue Prompt) */}
    <g className="gc-node gc-node-1">
      <rect x="44" y="96" width="54" height="54" rx="16" fill="#EDF2FE" stroke="#2A5FE8" strokeWidth="2" />
      <rect x="57" y="114" width="28" height="5" rx="2.5" fill="#2A5FE8" />
      <rect x="57" y="124" width="18" height="5" rx="2.5" fill="#14B8D4" />
    </g>

    {/* Node 2 (Top - Pink Identity / PII) */}
    <g className="gc-node gc-node-2">
      <rect x="163" y="34" width="54" height="54" rx="16" fill="#FDF0F6" stroke="#E8478E" strokeWidth="2" />
      <circle cx="190" cy="54" r="8" fill="#E8478E" />
      <path d="M175 74 C175 67 205 67 205 74" stroke="#E8478E" strokeWidth="3" strokeLinecap="round" />
    </g>

    {/* Node 3 (Right - Aqua Docs / Vectors) */}
    <g className="gc-node gc-node-3">
      <rect x="280" y="128" width="54" height="54" rx="16" fill="#EAF9FC" stroke="#14B8D4" strokeWidth="2" />
      <rect x="295" y="143" width="24" height="24" rx="5" fill="#14B8D4" fillOpacity="0.2" stroke="#14B8D4" strokeWidth="2" />
      <line x1="300" y1="152" x2="314" y2="152" stroke="#09697D" strokeWidth="2.4" strokeLinecap="round" />
      <line x1="300" y1="159" x2="310" y2="159" stroke="#09697D" strokeWidth="2.4" strokeLinecap="round" />
    </g>

    {/* Node 4 (Bottom - Green Verified / Ledger) */}
    <g className="gc-node gc-node-4">
      <rect x="163" y="222" width="54" height="54" rx="16" fill="#EAF8F2" stroke="#12A36F" strokeWidth="2" />
      <rect x="176" y="238" width="12" height="12" rx="3" fill="#12A36F" />
      <rect x="192" y="238" width="12" height="12" rx="3" fill="#FFB423" />
      <rect x="176" y="254" width="28" height="6" rx="3" fill="#12A36F" fillOpacity="0.45" />
    </g>

    {/* Accent Sparkles */}
    <circle cx="118" cy="64" r="5" fill="#FFB423" />
    <circle cx="272" cy="80" r="6" fill="#12A36F" fillOpacity="0.65" />
    <circle cx="100" cy="228" r="6" fill="#14B8D4" fillOpacity="0.65" />
    <circle cx="276" cy="238" r="5" fill="#E8478E" fillOpacity="0.7" />

    <defs>
      <radialGradient id="gc-bg-glow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(190 155) rotate(90) scale(132)">
        <stop stopColor="#2A5FE8" stopOpacity="0.14" />
        <stop offset="0.6" stopColor="#14B8D4" stopOpacity="0.09" />
        <stop offset="1" stopColor="#F4F8FF" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="gc-shield-grad" x1="165" y1="128" x2="215" y2="186" gradientUnits="userSpaceOnUse">
        <stop stopColor="#2A5FE8" />
        <stop offset="1" stopColor="#14B8D4" />
      </linearGradient>
    </defs>
  </svg>
)

export const EmptyChatIllustration: React.FC = () => (
  <svg width="88" height="68" viewBox="0 0 88 68" fill="none" aria-hidden="true">
    <rect x="8" y="10" width="48" height="32" rx="12" fill="#EDF2FE" stroke="#2A5FE8" strokeWidth="2" />
    <rect x="18" y="21" width="26" height="4" rx="2" fill="#2A5FE8" />
    <rect x="18" y="29" width="16" height="4" rx="2" fill="#14B8D4" />
    <rect x="34" y="28" width="46" height="30" rx="12" fill="#EAF9FC" stroke="#14B8D4" strokeWidth="2" />
    <circle cx="48" cy="43" r="3" fill="#2A5FE8" />
    <circle cx="57" cy="43" r="3" fill="#14B8D4" />
    <circle cx="66" cy="43" r="3" fill="#12A36F" />
  </svg>
)

export const EmptyDocsIllustration: React.FC = () => (
  <svg width="84" height="72" viewBox="0 0 84 72" fill="none" aria-hidden="true">
    <rect x="18" y="8" width="44" height="52" rx="10" fill="#EDF2FE" stroke="#BFD0EC" strokeWidth="2" />
    <rect x="24" y="14" width="44" height="50" rx="10" fill="#EAF9FC" stroke="#14B8D4" strokeWidth="2" />
    <rect x="34" y="28" width="24" height="4" rx="2" fill="#09697D" />
    <rect x="34" y="37" width="18" height="4" rx="2" fill="#14B8D4" />
    <circle cx="64" cy="20" r="9" fill="#FFB423" />
    <path d="M64 16V24M60 20H68" stroke="#14213D" strokeWidth="2" strokeLinecap="round" />
  </svg>
)

export const AllClearShieldIllustration: React.FC = () => (
  <svg width="72" height="72" viewBox="0 0 72 72" fill="none" aria-hidden="true">
    <circle cx="36" cy="36" r="32" fill="#EAF8F2" />
    <path
      d="M36 14 L54 21 V35 C54 46 46 54 36 58 C26 54 18 46 18 35 V21 L36 14 Z"
      fill="#12A36F"
    />
    <path d="M29 36 L34 41 L44 30" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

export const EmptyLedgerIllustration: React.FC = () => (
  <svg width="84" height="60" viewBox="0 0 84 60" fill="none" aria-hidden="true">
    <rect x="6" y="16" width="20" height="28" rx="6" fill="#EDF2FE" stroke="#2A5FE8" strokeWidth="2" />
    <rect x="32" y="16" width="20" height="28" rx="6" fill="#EAF9FC" stroke="#14B8D4" strokeWidth="2" />
    <rect x="58" y="16" width="20" height="28" rx="6" fill="#EAF8F2" stroke="#12A36F" strokeWidth="2" />
    <line x1="26" y1="30" x2="32" y2="30" stroke="#4A5A78" strokeWidth="2" />
    <line x1="52" y1="30" x2="58" y2="30" stroke="#4A5A78" strokeWidth="2" />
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
