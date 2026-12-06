import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-4 px-6">
      <h1 className="font-display text-3xl">This page doesn't exist</h1>
      <p className="text-muted">The link may be mistyped or the page may have moved.</p>
      <Link to="/" className="font-semibold text-cobalt underline underline-offset-4">
        Go to the home page
      </Link>
    </main>
  )
}
