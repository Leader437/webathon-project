import type { ReactNode } from 'react'
import { Brand } from '@/components/domain/Brand'
import { LoadBar } from '@/components/domain/LoadBar'

export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle: string
  children: ReactNode
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_minmax(0,520px)]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#0a1124] p-10 text-white lg:flex">
        <Brand tone="light" />
        <div className="flex max-w-md flex-col gap-6">
          <p className="font-display text-4xl text-white">Lahore — Multan — Karachi</p>
          <div className="rounded-[var(--radius-panel)] bg-white/5 p-5 ring-1 ring-white/10">
            <p className="mb-3 text-sm text-white/70">Return trip, Thu 10 Dec · 22-wheeler</p>
            <div className="[&_p]:text-white/70 [&_.text-ink]:text-white [&_.text-lacquer]:text-marigold">
              <LoadBar capacityKg={12000} bookedKg={7400} pendingKg={1200} size="lg" />
            </div>
          </div>
          <p className="text-white/70">
            Trucks already heading your way, with free space you can book by the kilo.
          </p>
        </div>
        <p className="text-sm text-white/50">Figures shown are an example.</p>
      </aside>
      <main className="flex flex-col px-5 py-8 sm:px-10">
        <div className="lg:hidden">
          <Brand />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <h1 className="text-3xl font-bold">{title}</h1>
          <p className="mt-2 mb-8 text-muted">{subtitle}</p>
          {children}
        </div>
      </main>
    </div>
  )
}
