import { useEffect, useState } from 'react'
import { Camera } from 'lucide-react'
import { compressImage } from '@/lib/image'

/** One photo, shrunk in the browser to fit the 1 MB upload limit. */
export function PhotoField({
  label,
  hint,
  value,
  onChange,
}: {
  label: string
  hint?: string
  value: Blob | null
  onChange: (photo: Blob | null) => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview)
    },
    [preview],
  )

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    setBusy(true)
    try {
      const blob = await compressImage(file)
      setPreview(URL.createObjectURL(blob))
      onChange(blob)
    } catch {
      setError('This photo could not be read. Try another one.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label className="relative grid aspect-[8/5] cursor-pointer place-items-center overflow-hidden rounded-[var(--radius-panel)] border border-dashed border-ink/25 bg-limewash/50 text-center transition-colors hover:border-ink/50 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-cobalt">
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
        {value && preview ? (
          <img src={preview} alt="" className="absolute inset-0 size-full object-cover" />
        ) : null}
        <span
          className={`relative flex flex-col items-center gap-1.5 px-3 text-sm font-semibold ${value && preview ? 'self-end rounded-full bg-sheet px-3 py-1 [margin-bottom:10px]' : ''}`}
        >
          {!(value && preview) && <Camera className="size-6 text-lacquer" aria-hidden="true" />}
          {busy ? 'Preparing photo…' : value ? `Change ${label.toLowerCase()} photo` : label}
        </span>
      </label>
      {error ? (
        <p role="alert" className="text-sm text-chili">
          {error}
        </p>
      ) : (
        hint && <p className="text-sm text-muted">{hint}</p>
      )}
    </div>
  )
}
