import type { ReactNode } from 'react'
import { NavLink, Link } from 'react-router-dom'
import { Brand } from '@/components/domain/Brand'
import { ButtonLink } from '@/components/ui/Button'
import { useMe } from '@/features/auth/api'

const PAGES = [
  { to: '/help', label: 'Help' },
  { to: '/prohibited-goods', label: 'Prohibited goods' },
  { to: '/terms', label: 'Terms' },
  { to: '/privacy', label: 'Privacy' },
]

/** Shared frame for the public reading pages: help, prohibited goods, terms and privacy. */
export function InfoLayout({
  title,
  intro,
  updated,
  children,
}: {
  title: string
  intro: string
  updated?: string
  children: ReactNode
}) {
  const { data: me } = useMe()
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-dust bg-sheet">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4">
          <Brand />
          {me ? (
            <ButtonLink size="sm" to={me.role === 'ADMIN' ? '/admin' : '/app'}>
              Open WapsiLoad
            </ButtonLink>
          ) : (
            <ButtonLink size="sm" to="/login">
              Log in
            </ButtonLink>
          )}
        </div>
      </header>
      <div className="mx-auto grid w-full max-w-5xl flex-1 gap-8 px-5 py-8 md:grid-cols-[180px_1fr] md:gap-14 md:py-14">
        <nav aria-label="Information pages" className="flex flex-wrap gap-1 self-start md:flex-col">
          {PAGES.map((p) => (
            <NavLink
              key={p.to}
              to={p.to}
              className={({ isActive }) =>
                `rounded-[var(--radius-control)] px-3 py-2 font-semibold ${isActive ? 'bg-lacquer text-white' : 'text-muted hover:bg-ink/5 hover:text-ink'}`
              }
            >
              {p.label}
            </NavLink>
          ))}
        </nav>
        <main className="min-w-0 max-w-[68ch]">
          <h1 className="font-display text-3xl md:text-4xl">{title}</h1>
          <p className="mt-4 text-lg text-muted">{intro}</p>
          {updated && <p className="mt-2 text-sm text-muted">Last changed {updated}</p>}
          <div className="mt-10 flex flex-col gap-9">{children}</div>
        </main>
      </div>
      <footer className="border-t border-dust px-5 py-6 text-center text-sm text-muted">
        <Link to="/" className="font-semibold text-ink underline underline-offset-4">
          WapsiLoad
        </Link>
        , part-load freight on return trucks across Pakistan
      </footer>
    </div>
  )
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 [&_li]:ml-5 [&_li]:list-disc [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1.5">
      <h2 className="text-xl font-bold">{title}</h2>
      {children}
    </section>
  )
}
