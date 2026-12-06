import { useState } from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Combobox } from './Combobox'
import { filterOptions } from './comboFilter'

const CITIES = [
  { value: '1', label: 'Karachi', hint: 'Sindh' },
  { value: '2', label: 'Dera Ghazi Khan', hint: 'Punjab' },
  { value: '3', label: 'Multan', hint: 'Punjab' },
  { value: '4', label: 'Rahim Yar Khan', hint: 'Punjab' },
  { value: '5', label: 'Mirpur Khas', hint: 'Sindh' },
]

function Harness({ onChange = () => {} }: { onChange?: (v: string) => void }) {
  const [value, setValue] = useState('')
  return (
    <form onSubmit={(e) => e.preventDefault()}>
      <Combobox
        label="From"
        options={CITIES}
        value={value}
        onChange={(v) => {
          setValue(v)
          onChange(v)
        }}
      />
      <button type="button">elsewhere</button>
    </form>
  )
}

describe('filterOptions', () => {
  it('ranks label prefix, then word prefix, then substring, then hint', () => {
    expect(filterOptions(CITIES, 'kha').map((o) => o.label)).toEqual([
      'Dera Ghazi Khan',
      'Rahim Yar Khan',
      'Mirpur Khas',
    ])
    expect(filterOptions(CITIES, 'k')[0].label).toBe('Karachi')
    expect(filterOptions(CITIES, 'sindh').map((o) => o.label)).toEqual(['Karachi', 'Mirpur Khas'])
    expect(filterOptions(CITIES, '  MUL ').map((o) => o.label)).toEqual(['Multan'])
    expect(filterOptions(CITIES, '')).toHaveLength(5)
  })
})

describe('Combobox', () => {
  it('filters the list below the input as you type and picks with Enter', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)
    const input = screen.getByRole('combobox', { name: 'From' })

    await user.click(input)
    expect(within(screen.getByRole('listbox')).getAllByRole('option')).toHaveLength(5)

    await user.type(input, 'mul')
    const options = within(screen.getByRole('listbox')).getAllByRole('option')
    expect(options.map((o) => o.textContent)).toEqual(['MultanPunjab'])

    await user.keyboard('{Enter}')
    expect(onChange).toHaveBeenCalledWith('3')
    expect(input).toHaveValue('Multan')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('moves with the arrow keys and selects by click', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)
    const input = screen.getByRole('combobox', { name: 'From' })

    await user.type(input, 'khan')
    await user.keyboard('{ArrowDown}{Enter}')
    expect(onChange).toHaveBeenLastCalledWith('4') // second match: Rahim Yar Khan

    await user.click(input)
    await user.click(screen.getByRole('option', { name: /Karachi/ }))
    expect(onChange).toHaveBeenLastCalledWith('1')
    expect(input).toHaveValue('Karachi')
  })

  it('shows "No matches", and Escape or leaving restores the chosen city', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const input = screen.getByRole('combobox', { name: 'From' })
    await user.type(input, 'multan{Enter}')

    await user.clear(input)
    await user.type(input, 'zzz')
    expect(screen.getByRole('listbox')).toHaveTextContent('No matches')
    await user.keyboard('{Escape}')
    expect(input).toHaveValue('Multan')

    await user.clear(input)
    await user.type(input, 'xyz')
    await user.click(screen.getByRole('button', { name: 'elsewhere' }))
    expect(input).toHaveValue('Multan')
  })

  it('accepts an exact name typed without picking', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)
    const input = screen.getByRole('combobox', { name: 'From' })
    await user.type(input, 'karachi')
    await user.click(screen.getByRole('button', { name: 'elsewhere' }))
    expect(onChange).toHaveBeenCalledWith('1')
  })
})
