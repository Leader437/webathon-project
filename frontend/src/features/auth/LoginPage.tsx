import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AuthLayout } from '@/layouts/AuthLayout'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/Field'
import { errorMessage } from '@/components/ui/States'
import { pkPhone } from '@/lib/validation'
import { useLogin } from './api'

const schema = z.object({
  phone: pkPhone,
  password: z.string().min(1, 'Enter your password'),
})
type FormIn = z.input<typeof schema>
type FormOut = z.output<typeof schema>

export function LoginPage() {
  const login = useLogin()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = params.get('next')
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormIn, unknown, FormOut>({ resolver: zodResolver(schema) })

  const onSubmit = handleSubmit((values) =>
    login.mutate(values, {
      onSuccess: (res) => {
        const home = res.user.role === 'ADMIN' ? '/admin' : '/app'
        navigate(next && next.startsWith(home) ? next : home, { replace: true })
      },
    }),
  )

  return (
    <AuthLayout title="Log in" subtitle="Use the mobile number you registered with.">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
        <TextField
          label="Mobile number"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="0300 1234567"
          error={errors.phone?.message}
          {...register('phone')}
        />
        <div className="flex flex-col gap-2">
          <TextField
            label="Password"
            type="password"
            autoComplete="current-password"
            error={errors.password?.message}
            {...register('password')}
          />
          <Link
            to="/forgot-password"
            className="self-start text-sm font-semibold text-cobalt underline underline-offset-4"
          >
            Forgot your password?
          </Link>
        </div>
        {login.isError && (
          <p
            className="rounded-[var(--radius-control)] bg-chili-50 px-3 py-2 text-sm text-chili"
            role="alert"
          >
            {errorMessage(login.error)}
          </p>
        )}
        <Button type="submit" size="lg" loading={login.isPending}>
          Log in
        </Button>
        <p className="text-muted">
          New to WapsiLoad?{' '}
          <Link to="/register" className="font-semibold text-cobalt underline underline-offset-4">
            Create an account
          </Link>
        </p>
      </form>
    </AuthLayout>
  )
}
