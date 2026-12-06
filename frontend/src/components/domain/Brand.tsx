import { Link } from 'react-router-dom'

export function BrandMark({ className = 'size-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#0F6B4E" />
      <rect x="5" y="11" width="15" height="11" rx="1.5" fill="#F2B21B" />
      <path d="M5 22h15l-1.5 2h-12z" fill="#F2B21B" opacity=".55" />
      <path d="M20 14.5h4.6l2.4 3.6V22h-7z" fill="#F3F5F0" />
      <circle cx="10" cy="23.5" r="2.4" fill="#16352E" stroke="#F3F5F0" strokeWidth="1" />
      <circle cx="23" cy="23.5" r="2.4" fill="#16352E" stroke="#F3F5F0" strokeWidth="1" />
    </svg>
  )
}

export function Brand({ to = '/', tone = 'ink' }: { to?: string; tone?: 'ink' | 'light' }) {
  return (
    <Link to={to} className="flex items-center gap-2.5 rounded-md" aria-label="WapsiLoad home">
      <BrandMark />
      <span
        className={`text-xl font-extrabold tracking-tight ${tone === 'light' ? 'text-white' : 'text-ink'}`}
        style={{ fontVariationSettings: "'wdth' 112" }}
      >
        WapsiLoad
      </span>
    </Link>
  )
}
