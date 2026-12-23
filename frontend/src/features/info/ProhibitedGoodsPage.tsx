import { InfoLayout, Section } from './InfoLayout'

export function ProhibitedGoodsPage() {
  return (
    <InfoLayout
      title="What you cannot send"
      intro="These goods are not allowed on any WapsiLoad booking. A carrier can refuse them at pickup, and accounts that send them are suspended."
      updated="23 December 2026"
    >
      <Section title="Never allowed">
        <ul>
          <li>Weapons, ammunition, explosives and fireworks</li>
          <li>Narcotics, and medicines without the required licence</li>
          <li>Smuggled, stolen or counterfeit goods</li>
          <li>Petrol, diesel, LPG and other gas cylinders</li>
          <li>Acids, poisons, radioactive and other hazardous chemicals</li>
          <li>Alcohol</li>
          <li>Live animals and human remains</li>
          <li>Cash, prize bonds, gold, jewellery and identity documents</li>
        </ul>
      </Section>
      <Section title="Talk to the carrier first">
        <ul>
          <li>
            Food that spoils or needs cooling: these are ordinary trucks, not refrigerated ones
          </li>
          <li>Glass, electronics and other fragile goods: agree on packing and loading</li>
          <li>Paint, batteries and cooking oil: say exactly what it is and how it is sealed</li>
          <li>Anything longer or taller than the truck bed</li>
        </ul>
      </Section>
      <Section title="Describe goods honestly">
        <p>
          Write what is really in the load and its real weight. The other goods on the truck, and
          the driver's safety, depend on it. The carrier may open and weigh a load at pickup with
          you present.
        </p>
      </Section>
    </InfoLayout>
  )
}
