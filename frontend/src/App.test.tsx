import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import '@testing-library/jest-dom'
import { expect, test } from 'vitest'
import App from './App'

test('redirects an unauthenticated dashboard visit to sign in', () => {
  localStorage.clear()
  render(<MemoryRouter initialEntries={['/dashboard']}><App /></MemoryRouter>)
  expect(screen.getByText(/sign in to your account/i)).toBeInTheDocument()
})
