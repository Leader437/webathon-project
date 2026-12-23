import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AuthLayout } from '@/layouts/AuthLayout'
import { Button, ButtonLink } from '@/components/ui/Button'
import { TextField } from '@/components/ui/Field'
import { FormError, errorMessage } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { password } from '@/lib/validation'
import { useResetPassword } from './api'

const schema = z.object({ password, repeat: z.string() }).refine((v) => v.password === v.repeat, {
  path: ['repeat'],
  message: 'The two passwords are different',
})
type Values = z.infer<typeof schema>

/** Opened from the WhatsApp link. The token sits after "#", so no server ever logs it. */
export function ResetPasswordPage() {
  const { hash } = useLocation()
  const [token] = useState(() => hash.slice(1))
  const reset = useResetPassword()
  const navigate = useNavigate()
  const toast = useToast()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema) })

  if (!token)
    return (
      <AuthLayout
        title="This link is incomplete"
        subtitle="Open it from the WhatsApp message again, or ask for a new one."
      >
        <ButtonLink to="/forgot-password">Ask for a new link</ButtonLink>
      </AuthLayout>
    )

  return (
    <AuthLayout title="Set a new password" subtitle="You will be logged out on every other device.">
      <form
        onSubmit={handleSubmit((v) =>
          reset.mutate(
            { token, password: v.password },
            {
              onSuccess: () => {
                toast.success('Password changed. Log in with the new one.')
                navigate('/login', { replace: true })
              },
            },
          ),
        )}
        noValidate
        className="flex flex-col gap-5"
      >
        <TextField
          label="New password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters, with a letter and a number."
          error={errors.password?.message}
          {...register('password')}
        />
        <TextField
          label="Repeat new password"
          type="password"
          autoComplete="new-password"
          error={errors.repeat?.message}
          {...register('repeat')}
        />
        {reset.isError && (
          <FormError>
            {errorMessage(reset.error)}{' '}
            <Link to="/forgot-password" className="font-semibold underline">
              Ask for a new link
            </Link>
          </FormError>
        )}
        <Button type="submit" size="lg" loading={reset.isPending}>
          Set new password
        </Button>
      </form>
    </AuthLayout>
  )
}
