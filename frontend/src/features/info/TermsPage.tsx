import { Link } from 'react-router-dom'
import { InfoLayout, Section } from './InfoLayout'

export function TermsPage() {
  return (
    <InfoLayout
      title="Terms of use"
      intro="The rules for using WapsiLoad, in plain words. By creating an account you agree to them."
      updated="23 December 2026"
    >
      <Section title="What WapsiLoad is">
        <p>
          WapsiLoad connects people who have goods to move (shippers) with truck owners who have
          free space on a trip they are already making (carriers). We do not own trucks, employ
          drivers or carry goods. The agreement to carry a load is between the shipper and the
          carrier.
        </p>
      </Section>
      <Section title="Your account">
        <ul>
          <li>Use your own name and a mobile number that belongs to you.</li>
          <li>Keep your password to yourself. You are responsible for what is done with it.</li>
          <li>Be at least 18 years old and allowed to make contracts.</li>
        </ul>
      </Section>
      <Section title="If you send goods">
        <ul>
          <li>Give the true weight, contents and addresses.</li>
          <li>
            Do not send anything on the{' '}
            <Link
              to="/prohibited-goods"
              className="font-semibold text-cobalt underline underline-offset-4"
            >
              prohibited goods list
            </Link>
            .
          </li>
          <li>Pack goods for the road and have them ready on the departure date.</li>
          <li>Pay the carrier the freight shown on the booking.</li>
          <li>Give the delivery code only to your receiver.</li>
        </ul>
      </Section>
      <Section title="If you carry goods">
        <ul>
          <li>Post only trips you mean to make, with a truck that is registered and roadworthy.</li>
          <li>Hold the licence and papers the law asks for, and follow load limits.</li>
          <li>Carry accepted loads with care and deliver them to the named receiver.</li>
          <li>Ask for the delivery code only when the goods have been handed over.</li>
          <li>Pay the commission shown on each delivered load.</li>
        </ul>
      </Section>
      <Section title="Prices and payment">
        <p>
          The carrier sets the rate per kg. The price is fixed when the shipper sends the request,
          and the shipper pays it to the carrier directly. WapsiLoad does not hold this money.
          Full-truck prices and savings shown on the site are estimates.
        </p>
      </Section>
      <Section title="Cancelling">
        <p>
          Either side can cancel before pickup. A carrier must give a reason. Repeated late
          cancellations can lead to suspension.
        </p>
      </Section>
      <Section title="Loss, damage and disputes">
        <p>
          The carrier is responsible for goods from pickup until delivery, as the law provides.
          WapsiLoad does not insure goods. If something goes wrong, report it from the shipment: we
          read both sides, share the booking record and try to help you agree. We cannot force
          either side to pay.
        </p>
      </Section>
      <Section title="Reviews and the verified badge">
        <p>
          Reviews must be honest and about the delivery. We may remove abusive ones. The badge means
          we looked at the carrier's CNIC and vehicle papers on one day. It is not a guarantee of
          their work.
        </p>
      </Section>
      <Section title="Suspension">
        <p>
          We can suspend an account that breaks these terms, puts people at risk or does not pay its
          dues. You can ask for the reason and reply through support.
        </p>
      </Section>
      <Section title="Our responsibility">
        <p>
          We work to keep the service running and the information right, but cannot promise it is
          always available or free of mistakes. As far as the law allows, WapsiLoad is not liable
          for losses that come from the agreement between a shipper and a carrier.
        </p>
      </Section>
      <Section title="Law and changes">
        <p>
          The laws of Pakistan apply. When these terms change, the date at the top changes, and
          using WapsiLoad after that means you accept the new version.
        </p>
      </Section>
    </InfoLayout>
  )
}
