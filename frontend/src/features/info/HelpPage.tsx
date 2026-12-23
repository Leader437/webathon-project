import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown } from 'lucide-react'
import { InfoLayout, Section } from './InfoLayout'

const A = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link to={to} className="font-semibold text-cobalt underline underline-offset-4">
    {children}
  </Link>
)

const GROUPS: { title: string; items: [string, ReactNode][] }[] = [
  {
    title: 'Sending goods',
    items: [
      [
        'How do I book space?',
        <>
          Search with your two cities, a date and the weight. Pick a truck, fill in the goods and
          the receiver, and send the request. The carrier accepts or rejects it, and you get an
          alert either way.
        </>,
      ],
      [
        'There is no truck on my route. What now?',
        <>
          After the search, press “Tell me when a truck is posted”. We watch the route for you, and
          carriers see that a load is waiting there.
        </>,
      ],
      [
        'What do I pay, and to whom?',
        <>
          Your weight times the carrier's rate per kg. You pay the carrier directly, in the way you
          both agree. The price is fixed when you send the request.
        </>,
      ],
      [
        'What is the delivery code?',
        <>
          A 6-digit code you get when the carrier accepts. Send it to your receiver. They give it to
          the driver only when the goods have arrived, and that is what marks the load as delivered.
        </>,
      ],
      [
        'The delivery code is locked.',
        <>
          Five wrong tries lock it for 30 minutes. If the code may have leaked, open the shipment
          and issue a new one; the lock ends at once.
        </>,
      ],
      [
        'Can I cancel?',
        <>
          Yes, until the goods are picked up. Open the shipment and press “Cancel booking”. After
          pickup, talk to the carrier or <A to="/app/support">report a problem</A>.
        </>,
      ],
    ],
  },
  {
    title: 'Carrying goods',
    items: [
      [
        'How do I post a return trip?',
        <>
          Add the cities in the order you pass them, the date, the free space and your rate per kg.
          Shippers between any two of those cities can book.
        </>,
      ],
      [
        'What does WapsiLoad charge?',
        <>
          A commission on each delivered load, shown on every request before you accept. You collect
          the full freight yourself and pay the commission later from the Dues page.
        </>,
      ],
      [
        'I got a load by phone. Can I add it?',
        <>
          Yes. Open the trip and press “Book space for a customer”. They get a tracking link and a
          delivery code without needing an account.
        </>,
      ],
      [
        'How do I get the verified badge?',
        <>
          On your account page, send a photo of your CNIC and of your vehicle registration. Support
          compares them with your account and answers in your alerts.
        </>,
      ],
      [
        'My truck broke down. What do I do?',
        <>
          Before pickup, cancel the booking with that reason so the shipper can find another truck.
          With goods on board, check in with a note, call the shipper, and{' '}
          <A to="/app/support">tell support</A> if you need help.
        </>,
      ],
    ],
  },
  {
    title: 'Account and safety',
    items: [
      [
        'I forgot my password.',
        <>
          Use <A to="/forgot-password">Forgot your password?</A> on the log-in page. Support sends a
          link to your registered number on WhatsApp.
        </>,
      ],
      [
        'How do I know who to trust?',
        <>
          Open the person's profile from the trip or request: the verified badge, finished trips and
          reviews are there. Only people who completed a delivery together can review each other.
        </>,
      ],
      [
        'Goods are damaged or missing.',
        <>
          Take photos, keep the bilty, and report it from the shipment page the same day. Support
          reads both sides. WapsiLoad does not insure goods, so arrange insurance for valuable
          loads.
        </>,
      ],
      [
        'Someone asked for my password or code.',
        <>
          Do not share it. WapsiLoad never asks for a password, and only the receiver gives the
          delivery code, to the driver, with the goods in front of them.
        </>,
      ],
    ],
  },
]

export function HelpPage() {
  return (
    <InfoLayout
      title="Help"
      intro="Short answers for shippers, carriers and receivers. If yours is not here, log in and write to support from your account."
    >
      {GROUPS.map((g) => (
        <Section key={g.title} title={g.title}>
          <div className="divide-y divide-dust rounded-[var(--radius-panel)] border border-dust bg-sheet">
            {g.items.map(([q, a]) => (
              <details key={q} className="group">
                <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-4 px-4 py-3 font-semibold [&::-webkit-details-marker]:hidden">
                  {q}
                  <ChevronDown
                    className="size-5 shrink-0 text-muted transition-transform group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <p className="px-4 pb-4 text-ink/85">{a}</p>
              </details>
            ))}
          </div>
        </Section>
      ))}
    </InfoLayout>
  )
}
