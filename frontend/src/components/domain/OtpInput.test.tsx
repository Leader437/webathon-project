import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { OtpInput } from './OtpInput'

function Harness() {
  const [value, setValue] = useState('')
  return (
    <>
      <p id="lbl">Delivery code</p>
      <OtpInput value={value} onChange={setValue} labelId="lbl" />
      <output data-testid="value">{value}</output>
    </>
  )
}

describe('OtpInput', () => {
  it('moves focus forward as digits are typed and ignores letters', async () => {
    render(<Harness />)
    await userEvent.click(screen.getByLabelText('Digit 1'))
    await userEvent.keyboard('12a3')
    expect(screen.getByTestId('value')).toHaveTextContent('123')
    expect(screen.getByLabelText('Digit 4')).toHaveFocus()
  })

  it('fills every box from a pasted code', async () => {
    render(<Harness />)
    await userEvent.click(screen.getByLabelText('Digit 1'))
    await userEvent.paste('482916')
    expect(screen.getByTestId('value')).toHaveTextContent('482916')
  })
})
