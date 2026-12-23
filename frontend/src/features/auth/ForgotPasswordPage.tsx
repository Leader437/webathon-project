import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link } from 'react-router-dom'
import { AuthLayout } from '@/layouts/AuthLayout'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/Field'
import { FormError, errorMessage } from '@/components/ui/States'
import { phoneLocal } from '@/lib/format'
import { pkPhone } from '@/lib/validation'
import { useForgotPassword } from './api'

const schema = z.object({ phone: pkPhone })

const BackToLogin = () => (
  <Link to="/login" className="font-semibold text-cobalt underline underline-offset-4">
    Back to log in
  </Link>
)

export function ForgotPasswordPage() {
  const forgot = useForgotPassword()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
  })

  if (forgot.isSuccess)
    return (
      <AuthLayout
        title="Request sent"
        subtitle="Support checks it, then sends you a link on WhatsApp."
      >
        <div className="flex flex-col gap-5">
          <p>
            If <span className="figures">{phoneLocal(forgot.variables.phone)}</span> has an account,
            a link to set a new password comes to that number on WhatsApp. It works once and for 24
            hours.
          </p>
          <p className="text-muted">
            WapsiLoad never asks for your password or delivery code. Don't share the link.
          </p>
          <BackToLogin />
        </div>
      </AuthLayout>
    )

  return (
    <AuthLayout
      title="Forgot your password?"
      subtitle="Enter the mobile number you registered with. We send a link to its WhatsApp."
    >
      <form
        onSubmit={handleSubmit((v) => forgot.mutate(v))}
        noValidate
        className="flex flex-col gap-5"
      >
        <TextField
          label="Mobile number"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="0300 1234567"
          error={errors.phone?.message}
          {...register('phone')}
        />
        {forgot.isError && <FormError>{errorMessage(forgot.error)}</FormError>}
        <Button type="submit" size="lg" loading={forgot.isPending}>
          Ask for a link
        </Button>
        <BackToLogin />
      </form>
    </AuthLayout>
  )
}
