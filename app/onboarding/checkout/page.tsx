import { Suspense } from 'react'
import CheckoutForm from './CheckoutForm'

export const metadata = { title: 'Checkout · LotPilot' }

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center">
          <div className="text-sm text-gray-400">Loading…</div>
        </div>
      }
    >
      <CheckoutForm />
    </Suspense>
  )
}
