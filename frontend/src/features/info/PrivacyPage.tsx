import { InfoLayout, Section } from './InfoLayout'

export function PrivacyPage() {
  return (
    <InfoLayout
      title="Privacy"
      intro="What WapsiLoad keeps about you, who can see it and how long it stays."
      updated="23 December 2026"
    >
      <Section title="What we keep">
        <ul>
          <li>Your name, mobile number and password (stored only as a one-way hash)</li>
          <li>Your business name, email and home city, if you add them</li>
          <li>Trips, bookings, addresses, check-ins, reviews and messages to support</li>
          <li>The name and mobile number of the receiver on each booking</li>
          <li>Photos you send: goods at delivery, payment receipts and verification papers</li>
        </ul>
        <p>If you add someone else's details, such as a receiver's, make sure they agree.</p>
      </Section>
      <Section title="Who can see it">
        <ul>
          <li>
            Any signed-in user can see your name, business, home city, finished trips and reviews on
            your profile. They cannot see your number or email there.
          </li>
          <li>
            The other side of a booking sees your mobile number once the booking is accepted, and
            the addresses and receiver on it.
          </li>
          <li>
            Anyone with a tracking link sees the route, check-ins, the carrier's first name and the
            delivery photo. They do not see the price, addresses or numbers.
          </li>
          <li>Carriers see how many kilos are waiting on a watched route, never whose they are.</li>
          <li>Only WapsiLoad support sees your CNIC, vehicle papers and payment receipts.</li>
        </ul>
        <p>
          We do not sell your data or show advertising. We share it with authorities only when the
          law requires it.
        </p>
      </Section>
      <Section title="Where it is stored">
        <p>
          The site, server and database run on Vercel, Render and Neon. Their computers may be
          outside Pakistan. Data travels over an encrypted connection.
        </p>
      </Section>
      <Section title="How long it stays">
        <ul>
          <li>Verification photos are deleted at once if we cannot verify you</li>
          <li>Alerts you have read are deleted after 90 days</li>
          <li>Old route alerts and password requests are deleted after 30 days</li>
          <li>
            Bookings, payments and reviews stay, because the other side and tax records depend on
            them
          </li>
        </ul>
      </Section>
      <Section title="Cookies">
        <p>One cookie keeps you logged in. There are no advertising or tracking cookies.</p>
      </Section>
      <Section title="Your choices">
        <p>
          You can correct most details on your account page. To get a copy of your data, close your
          account or have your photos deleted, write to support from your account.
        </p>
      </Section>
    </InfoLayout>
  )
}
