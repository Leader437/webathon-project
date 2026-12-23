import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { FormCombobox } from '@/components/ui/Combobox'
import { TextAreaField } from '@/components/ui/Field'
import {
  ErrorState,
  FormError,
  ListSkeleton,
  PageHeader,
  Panel,
  errorMessage,
} from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { useShipment } from '@/features/shipments/api'
import { formatDay } from '@/lib/format'
import { ticketCategoryLabel } from '@/lib/labels'
import { applyServerErrors, text } from '@/lib/validation'
import type { SupportTicket, TicketCategory } from '@/types/api'
import { useCreateTicket, useTickets } from './api'

const CATEGORIES = Object.keys(ticketCategoryLabel) as TicketCategory[]
const OPTIONS = CATEGORIES.map((c) => ({ value: c, label: ticketCategoryLabel[c] }))

const schema = z.object({
  category: z.enum(CATEGORIES as [TicketCategory, ...TicketCategory[]], {
    message: 'Choose what it is about',
  }),
  message: text('Your message', 10, 1000),
})
type FormIn = z.input<typeof schema>
type FormOut = z.output<typeof schema>

function AboutShipment({ id, onRemove }: { id: string; onRemove: () => void }) {
  const s = useShipment(id)
  if (!s.data) return null
  return (
    <p className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-control)] bg-limewash px-3 py-2 text-sm">
      <span>
        About <span className="figures">{s.data.referenceCode}</span>, {s.data.pickupStop.city.name}{' '}
        to {s.data.dropStop.city.name}
      </span>
      <button type="button" onClick={onRemove} className="font-semibold text-cobalt">
        Not about this
      </button>
    </p>
  )
}

function ReportForm({ shipmentId, clear }: { shipmentId?: string; clear: () => void }) {
  const create = useCreateTicket()
  const toast = useToast()
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(schema),
    defaultValues: { message: '' },
  })
  const onSubmit = handleSubmit((v) =>
    create.mutate(
      { ...v, shipmentId },
      {
        onSuccess: () => {
          toast.success('Report sent')
          reset({ message: '' })
          clear()
        },
        onError: (e) => applyServerErrors(e, setError),
      },
    ),
  )
  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {shipmentId && <AboutShipment id={shipmentId} onRemove={clear} />}
      <FormCombobox
        control={control}
        name="category"
        label="What is it about?"
        placeholder="Choose one"
        options={OPTIONS}
        error={errors.category?.message}
      />
      <TextAreaField
        label="What happened?"
        rows={5}
        maxLength={1000}
        hint="Say when and where. Never write your password or a delivery code here."
        error={errors.message?.message}
        {...register('message')}
      />
      {create.isError && !Object.keys(errors).length && (
        <FormError>{errorMessage(create.error)}</FormError>
      )}
      <Button type="submit" className="self-start" loading={create.isPending}>
        Send report
      </Button>
    </form>
  )
}

function TicketItem({ t }: { t: SupportTicket }) {
  return (
    <li className="p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold">{ticketCategoryLabel[t.category]}</p>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${t.status === 'OPEN' ? 'bg-marigold-50 text-marigold-ink' : 'bg-success-50 text-success'}`}
        >
          {t.status === 'OPEN' ? 'Waiting for support' : 'Answered'}
        </span>
      </div>
      <p className="mt-0.5 text-sm text-muted">
        {formatDay(t.createdAt)}
        {t.shipment && (
          <>
            , about{' '}
            <Link
              to={`/app/shipments/${t.shipment.id}`}
              className="figures text-cobalt underline underline-offset-4"
            >
              {t.shipment.referenceCode}
            </Link>
          </>
        )}
      </p>
      <p className="mt-2 max-w-prose break-words whitespace-pre-line">{t.message}</p>
      {t.reply && (
        <div className="mt-3 rounded-[var(--radius-control)] bg-success-50 px-3 py-2.5">
          <p className="text-sm font-semibold text-success">Support replied</p>
          <p className="mt-0.5 break-words whitespace-pre-line">{t.reply}</p>
        </div>
      )}
    </li>
  )
}

export function SupportPage() {
  const [sp, setSp] = useSearchParams()
  const tickets = useTickets()
  return (
    <>
      <PageHeader
        title="Support"
        subtitle="Tell us about a problem. The reply comes here and to your alerts."
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_1fr] lg:items-start">
        <Panel>
          <h2 className="mb-4 text-lg font-bold">Report a problem</h2>
          <ReportForm
            shipmentId={sp.get('shipment') ?? undefined}
            clear={() => setSp({}, { replace: true })}
          />
        </Panel>
        <section aria-labelledby="reports-h">
          <h2 id="reports-h" className="mb-3 text-lg font-bold">
            Your reports
          </h2>
          {tickets.isPending ? (
            <ListSkeleton rows={1} />
          ) : tickets.isError ? (
            <ErrorState error={tickets.error} onRetry={() => void tickets.refetch()} />
          ) : tickets.data.length === 0 ? (
            <p className="rounded-[var(--radius-panel)] border border-dashed border-dust p-5 text-muted">
              Nothing reported. For common questions, read{' '}
              <Link to="/help" className="font-semibold text-cobalt underline underline-offset-4">
                the help page
              </Link>
              .
            </p>
          ) : (
            <ul className="divide-y divide-dust rounded-[var(--radius-panel)] border border-dust bg-sheet">
              {tickets.data.map((t) => (
                <TicketItem key={t.id} t={t} />
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}
