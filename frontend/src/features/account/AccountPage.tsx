import { useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronRight, LogOut } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { FormCombobox } from '@/components/ui/Combobox'
import { TextField } from '@/components/ui/Field'
import { FormError, PageHeader, Panel, errorMessage } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { Rating, VerifiedBadge } from '@/components/domain/Trust'
import { useLogout, useMe } from '@/features/auth/api'
import { useCities } from '@/features/cities/api'
import { cityOptions } from '@/features/cities/options'
import { formatDay, phoneLocal } from '@/lib/format'
import { applyServerErrors, text } from '@/lib/validation'
import type { User } from '@/types/api'
import { useUpdateProfile } from './api'
import { PasswordForm } from './PasswordForm'
import { VerificationCard } from './VerificationCard'

const schema = z.object({
  fullName: text('Full name', 2, 100),
  businessName: z.string().trim().max(120, 'Use 120 characters or fewer'),
  email: z.union([z.literal(''), z.email('Enter an email like name@example.com')]),
  homeCityId: z.coerce.number().int(),
})
type FormIn = z.input<typeof schema>
type FormOut = z.output<typeof schema>

function ProfileForm({ me }: { me: User }) {
  const cities = useCities()
  const update = useUpdateProfile()
  const toast = useToast()
  const cityList = useMemo(
    () => [{ value: '0', label: 'Not set' }, ...cityOptions(cities.data)],
    [cities.data],
  )
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty },
  } = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: me.fullName,
      businessName: me.businessName ?? '',
      email: me.email ?? '',
      homeCityId: me.homeCityId ?? 0,
    },
  })

  const onSubmit = handleSubmit((v) =>
    update.mutate(
      {
        // A verified name is locked, so it is not sent at all.
        ...(me.verified ? {} : { fullName: v.fullName }),
        businessName: v.businessName || null,
        email: v.email || null,
        homeCityId: v.homeCityId || null,
      },
      {
        onSuccess: () => {
          reset(v)
          toast.success('Changes saved')
        },
        onError: (e) => applyServerErrors(e, setError),
      },
    ),
  )

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <TextField
        label="Full name"
        autoComplete="name"
        readOnly={me.verified}
        hint={me.verified ? 'Verified with your CNIC. Ask support to change it.' : undefined}
        error={errors.fullName?.message}
        {...register('fullName')}
      />
      <TextField
        label="Business name (optional)"
        autoComplete="organization"
        error={errors.businessName?.message}
        {...register('businessName')}
      />
      <TextField
        label="Email (optional)"
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        {...register('email')}
      />
      <FormCombobox
        control={control}
        name="homeCityId"
        label="Home city"
        placeholder="Type a city"
        options={cityList}
        error={errors.homeCityId?.message}
      />
      <TextField
        label="Mobile number"
        value={phoneLocal(me.phone)}
        readOnly
        hint="You log in with this number. Ask support to change it."
      />
      {update.isError && !Object.keys(errors).length && (
        <FormError>{errorMessage(update.error)}</FormError>
      )}
      <Button type="submit" className="self-start" disabled={!isDirty} loading={update.isPending}>
        Save changes
      </Button>
    </form>
  )
}

const LINKS = [
  { to: '/app/support', label: 'Support and reports' },
  { to: '/help', label: 'Help and questions' },
  { to: '/prohibited-goods', label: 'What you cannot send' },
  { to: '/terms', label: 'Terms of use' },
  { to: '/privacy', label: 'Privacy' },
]

export function AccountPage() {
  const { data: me } = useMe()
  const logout = useLogout()
  const navigate = useNavigate()
  if (!me) return null
  const carrier = me.role === 'CARRIER'
  return (
    <>
      <PageHeader
        title="Account"
        subtitle={`${carrier ? 'Carrier' : 'Shipper'} since ${formatDay(me.createdAt)}`}
      />
      <div className="grid gap-5 lg:grid-cols-[1fr_360px] lg:items-start">
        <div className="flex flex-col gap-5">
          <Panel>
            <h2 className="mb-4 text-lg font-bold">Your details</h2>
            <ProfileForm me={me} />
          </Panel>
          <Panel>
            <h2 className="mb-4 text-lg font-bold">Password</h2>
            <PasswordForm />
          </Panel>
        </div>
        <div className="flex flex-col gap-5">
          <Panel>
            <h2 className="font-bold">What others see</h2>
            <p className="mt-2 flex flex-wrap items-center gap-2">
              {me.verified && <VerifiedBadge />}
              <Rating avg={me.ratingAvg} count={me.ratingCount} />
            </p>
            <Link
              to={`/app/people/${me.id}`}
              className="mt-3 inline-block text-sm font-semibold text-cobalt underline underline-offset-4"
            >
              Open your public profile
            </Link>
          </Panel>
          {carrier && <VerificationCard />}
          <nav
            aria-label="Help"
            className="overflow-hidden rounded-[var(--radius-panel)] border border-dust bg-sheet"
          >
            {LINKS.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                className="flex min-h-12 items-center justify-between gap-3 border-b border-dust px-4 font-semibold last:border-0 hover:bg-ink/[0.03]"
              >
                {l.label}
                <ChevronRight className="size-4 text-muted" aria-hidden="true" />
              </Link>
            ))}
          </nav>
          <Button
            variant="secondary"
            icon={<LogOut className="size-4" />}
            loading={logout.isPending}
            onClick={() =>
              logout.mutate(undefined, { onSettled: () => navigate('/login', { replace: true }) })
            }
          >
            Log out
          </Button>
        </div>
      </div>
    </>
  )
}
