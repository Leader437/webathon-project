import { MessageCircle, Phone } from 'lucide-react'
import { buttonClasses } from '@/components/ui/Button'
import { phoneLocal, whatsappUrl } from '@/lib/format'

/** Call and WhatsApp, side by side: most trade in Pakistan runs on one of the two. */
export function ContactLinks({
  phone,
  message,
  className = '',
}: {
  phone: string
  message?: string
  className?: string
}) {
  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      <a href={`tel:${phone}`} className={buttonClasses('secondary', 'sm', 'figures')}>
        <Phone className="size-4" aria-hidden="true" /> {phoneLocal(phone)}
      </a>
      <a
        href={whatsappUrl(phone, message)}
        target="_blank"
        rel="noreferrer"
        className={buttonClasses('secondary', 'sm')}
      >
        <MessageCircle className="size-4" aria-hidden="true" /> WhatsApp
      </a>
    </div>
  )
}
