import { PasswordForm } from '@/features/account/PasswordForm'
import { useMe } from '@/features/auth/api'
import { AdminHeader, Card } from './ui'

export function AdminAccountPage() {
  const { data: me } = useMe()
  return (
    <>
      <AdminHeader
        title="Your password"
        subtitle={`Signed in as ${me?.fullName ?? 'admin'}. This account opens the whole panel, so use a password you use nowhere else.`}
      />
      <Card className="max-w-xl">
        <PasswordForm />
      </Card>
    </>
  )
}
