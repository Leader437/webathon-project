import { useEffect, useState, type FormEvent } from 'react'
import { CheckCircle2, Clock3, Copy, ImageUp, Send, Wallet, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/Field'
import { ErrorState, ListSkeleton } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import '@/features/admin/admin.css'
import { CountUp, Segmented } from '@/features/admin/ui'
import { ApiError } from '@/lib/http'
import { compressImage } from '@/lib/image'
import { formatMoney } from '@/lib/format'
import type { CarrierPayment, PaymentMethod, PaymentSummary } from '@/types/api'
import { METHOD_LABEL, usePaymentSummary, useSubmitPayment } from './api'

const dateTime = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Karachi',
})

function StatusPill({ status }: { status: CarrierPayment['status'] }) {
  const map = {
    PENDING: { cls: 'bg-marigold-50 text-marigold-ink', icon: Clock3, label: 'Under review' },
    VERIFIED: { cls: 'bg-success-50 text-success', icon: CheckCircle2, label: 'Verified' },
    REJECTED: { cls: 'bg-chili-50 text-chili', icon: XCircle, label: 'Not accepted' },
  }[status]
  const Icon = map.icon
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${map.cls}`}
    >
      <Icon className="size-3.5" aria-hidden="true" /> {map.label}
    </span>
  )
}

function Hero({ d }: { d: PaymentSummary }) {
  const clear = d.balancePaisa <= 0
  return (
    <section className="adm-hero mb-6 p-6 md:p-8">
      <p className="adm-eyebrow text-white/60">Platform dues</p>
      <p className="adm-num mt-3 text-[2.6rem] text-white md:text-[3.2rem]">
        <CountUp value={Math.max(d.balancePaisa, 0)} format={formatMoney} />
      </p>
      <p className="mt-2 max-w-xl text-sm text-white/70">
        {clear
          ? 'You are all paid up. Thank you.'
          : `${d.commissionBps / 100}% commission on ${d.deliveredShipments} delivered load${d.deliveredShipments === 1 ? '' : 's'}, less what you have paid.`}
      </p>
      <dl className="mt-6 grid grid-cols-3 gap-3 border-t border-white/10 pt-5 text-sm">
        {(
          [
            ['Total commission', d.owedPaisa],
            ['Paid and verified', d.paidPaisa],
            ['Under review', d.pendingPaisa],
          ] as const
        ).map(([label, v]) => (
          <div key={label}>
            <dt className="text-white/55">{label}</dt>
            <dd className="adm-num mt-1 text-lg text-white">{formatMoney(v)}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function PayTo({ d }: { d: PaymentSummary }) {
  const toast = useToast()
  const accounts = [
    {
      method: 'EASYPAISA' as const,
      number: d.payTo.easypaisa,
      tone: 'bg-[#e8f7ee] text-[#16794a]',
    },
    { method: 'JAZZCASH' as const, number: d.payTo.jazzcash, tone: 'bg-[#fdecec] text-[#b4232a]' },
  ]
  return (
    <section className="adm-card p-5">
      <h2 className="adm-title text-base">1. Send the money</h2>
      <p className="mt-1 text-sm text-muted">
        Use Easypaisa or JazzCash
        {d.payTo.accountTitle ? (
          <>
            {' '}
            to <strong className="text-ink">{d.payTo.accountTitle}</strong>
          </>
        ) : null}
        . Keep the receipt screen.
      </p>
      <ul className="mt-4 flex flex-col gap-3">
        {accounts.map((a) => (
          <li
            key={a.method}
            className="flex items-center justify-between gap-3 rounded-2xl border border-dust px-4 py-3"
          >
            <span className="flex items-center gap-3">
              <span
                className={`grid size-10 place-items-center rounded-full text-xs font-extrabold ${a.tone}`}
                aria-hidden="true"
              >
                {a.method === 'EASYPAISA' ? 'EP' : 'JC'}
              </span>
              <span>
                <span className="block text-sm font-semibold">{METHOD_LABEL[a.method]}</span>
                <span className="figures block text-lg font-bold">
                  {a.number ?? 'Ask WapsiLoad support'}
                </span>
              </span>
            </span>
            {a.number && (
              <button
                type="button"
                onClick={() =>
                  void navigator.clipboard
                    ?.writeText(a.number ?? '')
                    .then(() => toast.success(`${METHOD_LABEL[a.method]} number copied`))
                }
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-cobalt hover:bg-ink/5"
              >
                <Copy className="size-4" aria-hidden="true" /> Copy
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

function PayForm({ d }: { d: PaymentSummary }) {
  const toast = useToast()
  const submit = useSubmitPayment()
  const due = Math.max(d.balancePaisa - d.pendingPaisa, 0)
  const [method, setMethod] = useState<PaymentMethod>('EASYPAISA')
  const [amount, setAmount] = useState(due ? String(Math.ceil(due / 100)) : '')
  const [ref, setRef] = useState('')
  const [shot, setShot] = useState<Blob | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview])

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      const blob = await compressImage(file)
      setShot(blob)
      setPreview(URL.createObjectURL(blob))
      setErrors((e) => ({ ...e, screenshot: '' }))
    } catch (e) {
      setErrors((x) => ({ ...x, screenshot: (e as Error).message }))
    } finally {
      setBusy(false)
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    const next: Record<string, string> = {}
    const rupees = Number(amount)
    if (!Number.isFinite(rupees) || rupees < 1) next.amountPaisa = 'Enter the amount you sent'
    if (!/^[A-Za-z0-9-]{6,40}$/.test(ref.trim()))
      next.transactionRef = 'Enter the transaction ID (TID) from your receipt'
    if (!shot) next.screenshot = 'Attach a screenshot of the receipt'
    setErrors(next)
    if (Object.keys(next).length || !shot) return
    submit.mutate(
      {
        amountPaisa: Math.round(rupees * 100),
        method,
        transactionRef: ref.trim(),
        screenshot: shot,
      },
      {
        onSuccess: () => {
          toast.success('Payment sent for review')
          setRef('')
          setShot(null)
          setPreview(null)
          setAmount('')
        },
        onError: (err) => {
          const fields = err instanceof ApiError ? err.details?.fields : undefined
          if (fields && typeof fields === 'object') {
            setErrors(
              Object.fromEntries(
                Object.entries(fields as Record<string, string[]>).map(([k, v]) => [
                  k,
                  err instanceof ApiError && err.code === 'ALREADY_EXISTS'
                    ? err.message
                    : String(v[0]),
                ]),
              ),
            )
          } else toast.error(err instanceof ApiError ? err.message : 'Could not send. Try again.')
        },
      },
    )
  }

  return (
    <form onSubmit={onSubmit} noValidate className="adm-card flex flex-col gap-4 p-5">
      <div>
        <h2 className="adm-title text-base">2. Upload the receipt</h2>
        <p className="mt-1 text-sm text-muted">
          We check it against our account and take it off your dues, usually within a day.
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Sent with</span>
        <Segmented
          label="Payment method"
          value={method}
          onChange={setMethod}
          options={[
            { value: 'EASYPAISA', label: 'Easypaisa' },
            { value: 'JAZZCASH', label: 'JazzCash' },
          ]}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Amount sent"
          type="number"
          inputMode="numeric"
          prefix="Rs"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          hint={due ? `Still due: ${formatMoney(due)}` : undefined}
          error={errors.amountPaisa}
        />
        <TextField
          label="Transaction ID (TID)"
          autoComplete="off"
          placeholder="e.g. 31245678901"
          value={ref}
          onChange={(e) => setRef(e.target.value)}
          error={errors.transactionRef}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Receipt screenshot</span>
        <label
          className={`flex cursor-pointer items-center gap-4 rounded-2xl border-2 border-dashed p-4 transition-colors hover:bg-ink/[0.03] ${errors.screenshot ? 'border-chili/50' : 'border-dust'}`}
        >
          {preview ? (
            <img src={preview} alt="Receipt preview" className="size-20 rounded-xl object-cover" />
          ) : (
            <span className="grid size-20 place-items-center rounded-xl bg-lacquer-50 text-lacquer">
              <ImageUp className="size-7" aria-hidden="true" />
            </span>
          )}
          <span className="text-sm">
            <span className="block font-semibold">
              {busy ? 'Preparing…' : preview ? 'Change screenshot' : 'Choose screenshot'}
            </span>
            <span className="text-muted">JPEG, PNG or WebP. We shrink it for you.</span>
          </span>
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => void onFile(e.target.files?.[0])}
          />
        </label>
        {errors.screenshot && (
          <p className="text-sm text-chili" role="alert">
            {errors.screenshot}
          </p>
        )}
      </div>
      <Button
        type="submit"
        size="lg"
        loading={submit.isPending}
        disabled={busy}
        icon={<Send className="size-5" />}
      >
        Send for verification
      </Button>
    </form>
  )
}

function History({ items }: { items: CarrierPayment[] }) {
  return (
    <section className="adm-card p-5">
      <h2 className="adm-title mb-4 text-base">Your payments</h2>
      {items.length === 0 ? (
        <p className="text-sm text-muted">Payments you send appear here with their status.</p>
      ) : (
        <ul className="divide-y divide-dust">
          {items.map((p) => (
            <li key={p.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="adm-num text-lg">{formatMoney(p.amountPaisa)}</p>
                <p className="text-sm text-muted">
                  {METHOD_LABEL[p.method]} · <span className="adm-mono">{p.transactionRef}</span> ·{' '}
                  {dateTime.format(new Date(p.createdAt))}
                </p>
                {p.reviewNote && (
                  <p
                    className={`mt-1 text-sm ${p.status === 'REJECTED' ? 'text-chili' : 'text-muted'}`}
                  >
                    {p.reviewNote}
                  </p>
                )}
              </div>
              <StatusPill status={p.status} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function PaymentsPage() {
  const q = usePaymentSummary()
  if (q.isPending) return <ListSkeleton rows={3} />
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />
  const d = q.data
  return (
    <>
      <header className="mb-6">
        <p className="adm-eyebrow mb-2 flex items-center gap-1.5 text-lacquer">
          <Wallet className="size-3.5" aria-hidden="true" /> Dues
        </p>
        <h1 className="adm-title text-[1.75rem] md:text-[2.1rem]">Pay WapsiLoad</h1>
        <p className="mt-1.5 text-muted">
          You collect freight from your customers yourself. Our share is the commission on each
          delivered load.
        </p>
      </header>
      <Hero d={d} />
      {/* Phone order: where to pay, the upload form, then history. Desktop: form on the right. */}
      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr] lg:items-start">
        <PayTo d={d} />
        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <PayForm d={d} />
        </div>
        <History items={d.payments} />
      </div>
    </>
  )
}
