import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { PackageSearch, Truck } from 'lucide-react'
import { AuthLayout } from '@/layouts/AuthLayout'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/Field'
import { errorMessage } from '@/components/ui/States'
import { applyServerErrors, optionalText, password, pkPhone, text } from '@/lib/validation'
import { useRegister } from './api'

const schema = z.object({
  role: z.enum(['SHIPPER', 'CARRIER'], { message: 'Choose how you will use WapsiLoad' }),
  fullName: text('Full name', 2, 100),
  businessName: optionalText(120),
  phone: pkPhone,
  password,
})
type FormIn = z.input<typeof schema>
type FormOut = z.output<typeof schema>

const roles = [
  {
    value: 'CARRIER',
    title: 'I have a truck',
    body: 'Post return trips and earn from free space.',
    icon: Truck,
  },
  {
    value: 'SHIPPER',
    title: 'I ship goods',
    body: 'Find trucks going your way and pay per kg.',
    icon: PackageSearch,
  },
] as const

export function RegisterPage() {
  const registerUser = useRegister()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors },
  } = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(schema),
    defaultValues: { role: params.get('role') === 'carrier' ? 'CARRIER' : undefined },
  })
  const role = watch('role')

  const onSubmit = handleSubmit((values) =>
    registerUser.mutate(values, {
      onSuccess: () => navigate('/app', { replace: true }),
      onError: (error) => applyServerErrors(error, setError),
    }),
  )

  return (
    <AuthLayout
      title="Create your account"
      subtitle="It takes a minute. No broker, no fees to join."
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-sm font-semibold">How will you use WapsiLoad?</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {roles.map((r) => (
              <label
                key={r.value}
                className={`flex cursor-pointer flex-col gap-1 rounded-[var(--radius-panel)] border-2 bg-sheet p-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-cobalt ${
                  role === r.value
                    ? 'border-lacquer bg-lacquer-50'
                    : 'border-dust hover:border-ink/30'
                }`}
              >
                <input type="radio" value={r.value} className="sr-only" {...register('role')} />
                <r.icon
                  className={`size-6 ${role === r.value ? 'text-lacquer' : 'text-muted'}`}
                  aria-hidden="true"
                />
                <span className="font-bold">{r.title}</span>
                <span className="text-sm text-muted">{r.body}</span>
              </label>
            ))}
          </div>
          {errors.role && (
            <p className="text-sm text-chili" role="alert">
              {errors.role.message}
            </p>
          )}
        </fieldset>
        <TextField
          label="Full name"
          autoComplete="name"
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
          label="Mobile number"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="0300 1234567"
          hint="You will log in with this number."
          error={errors.phone?.message}
          {...register('phone')}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters, with a letter and a number."
          error={errors.password?.message}
          {...register('password')}
        />
        {registerUser.isError && !Object.keys(errors).length && (
          <p
            className="rounded-[var(--radius-control)] bg-chili-50 px-3 py-2 text-sm text-chili"
            role="alert"
          >
            {errorMessage(registerUser.error)}
          </p>
        )}
        <Button type="submit" size="lg" loading={registerUser.isPending}>
          Create account
        </Button>
        <p className="text-sm text-muted">
          By creating an account you agree to the{' '}
          <Link to="/terms" className="font-semibold text-cobalt underline underline-offset-4">
            terms of use
          </Link>{' '}
          and the{' '}
          <Link to="/privacy" className="font-semibold text-cobalt underline underline-offset-4">
            privacy notice
          </Link>
          .
        </p>
        <p className="text-muted">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-cobalt underline underline-offset-4">
            Log in
          </Link>
        </p>
      </form>
    </AuthLayout>
  )
}
