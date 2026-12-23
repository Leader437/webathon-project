import { useEffect } from 'react'
import { Outlet, useLocation, useMatches, useNavigationType } from 'react-router-dom'

const DEFAULT_TITLE = document.title

/** Page titles (from each route's `handle.title`) and scroll-to-top on a new page. */
export function Root() {
  const { pathname, hash } = useLocation()
  const type = useNavigationType()
  const title = useMatches()
    .map((m) => (m.handle as { title?: string } | undefined)?.title)
    .findLast(Boolean)

  useEffect(() => {
    document.title = title ? `${title} | WapsiLoad` : DEFAULT_TITLE
  }, [title])

  useEffect(() => {
    // Back and forward keep the browser's own scroll position; filters only change the query.
    if (type !== 'POP' && !hash) window.scrollTo(0, 0)
  }, [pathname, hash, type])

  return <Outlet />
}
