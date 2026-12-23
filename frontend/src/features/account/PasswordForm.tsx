import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/Field'
import { FormError, errorMessage } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { ApiError } from '@/lib/http'
import { applyServerErrors, password } from '@/lib/validation'
import { useChangePassword } from './api'

const schema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: password,
    repeat: z.string(),
  })
  .refine((v) => v.newPassword === v.repeat, {
    path: ['repeat'],
    message: 'The two passwords are different',
  })
type Values = z.infer<typeof schema>

/** Used by shippers and carriers on Account, and by admins in the panel. */
export function PasswordForm() {
  const change = useChangePassword()
  const toast = useToast()
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema) })

  const onSubmit = handleSubmit(({ currentPassword, newPassword }) =>
    change.mutate(
      { currentPassword, newPassword },
      {
        onSuccess: () => {
          reset()
          toast.success('Password changed. Other devices are logged out.')
        },
        onError: (e) => {
          if (e instanceof ApiError && e.code === 'INVALID_CREDENTIALS')
            setError('currentPassword', { message: 'This is not your current password' })
          else applyServerErrors(e, setError)
        },
      },
    ),
  )

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <TextField
        label="Current password"
        type="password"
        autoComplete="current-password"
        error={errors.currentPassword?.message}
        {...register('currentPassword')}
      />
      <TextField
        label="New password"
        type="password"
        autoComplete="new-password"
        hint="At least 8 characters, with a letter and a number."
        error={errors.newPassword?.message}
        {...register('newPassword')}
      />
      <TextField
        label="Repeat new password"
        type="password"
        autoComplete="new-password"
        error={errors.repeat?.message}
        {...register('repeat')}
      />
      {change.isError && !Object.keys(errors).length && (
        <FormError>{errorMessage(change.error)}</FormError>
      )}
      <Button type="submit" className="self-start" loading={change.isPending}>
        Change password
      </Button>
    </form>
  )
}
