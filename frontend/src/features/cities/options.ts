import type { ComboOption } from '@/components/ui/comboFilter'
import type { City } from '@/types/api'

export const provinceLabel: Record<string, string> = {
  SINDH: 'Sindh',
  PUNJAB: 'Punjab',
  KHYBER_PAKHTUNKHWA: 'KP',
  BALOCHISTAN: 'Balochistan',
  ISLAMABAD_CAPITAL_TERRITORY: 'ICT',
  GILGIT_BALTISTAN: 'Gilgit-Baltistan',
  AZAD_KASHMIR: 'AJK',
}

/** Cities as combobox options, alphabetical, with the province as the hint. */
export function cityOptions(cities: City[] | undefined): ComboOption[] {
  return [...(cities ?? [])]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((c) => ({
      value: String(c.id),
      label: c.name,
      hint: provinceLabel[c.province] ?? c.province,
    }))
}
