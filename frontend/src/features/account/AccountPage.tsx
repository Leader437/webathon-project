import { useNavigate } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { PageHeader, Panel } from '@/components/ui/States'
import { useLogout, useMe } from '@/features/auth/api'

export function AccountPage() {
  const { data: me } = useMe()
  const logout = useLogout()
  const navigate = useNavigate()
  if (!me) return null
  return (
    <>
      <PageHeader title="Account" />
      <Panel className="max-w-xl">
        <dl className="flex flex-col divide-y divide-dust">
          {[
            ['Name', me.fullName],
            ['Business', me.businessName ?? 'Not set'],
            ['Mobile number', me.phone],
            ['Account type', me.role === 'CARRIER' ? 'Carrier (truck owner)' : 'Shipper'],
            [
              'Member since',
              new Date(me.createdAt).toLocaleDateString('en-GB', {
                month: 'long',
                year: 'numeric',
              }),
            ],
          ].map(([k, v]) => (
            <div key={k} className="flex flex-wrap justify-between gap-2 py-3">
              <dt className="text-muted">{k}</dt>
              <dd className="font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        <Button
          variant="secondary"
          className="mt-5"
          icon={<LogOut className="size-4" />}
          loading={logout.isPending}
          onClick={() =>
            logout.mutate(undefined, { onSettled: () => navigate('/login', { replace: true }) })
          }
        >
          Log out
        </Button>
      </Panel>
    </>
  )
}
