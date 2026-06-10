'use client'

import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

const PLAN_CONFIG: Record<string, { label: string; price: string; locked: boolean }> = {
  founding: { label: 'Founding Rate', price: '$499/month CAD', locked: true },
  standard: { label: 'Standard', price: '$799/month CAD', locked: false },
  smalllot: { label: 'Small Lot', price: '$299/month CAD', locked: false },
}

export default function CheckoutForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const planId = searchParams.get('plan') ?? 'founding'
  const plan = PLAN_CONFIG[planId] ?? PLAN_CONFIG['founding']

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleConfirm() {
    setLoading(true)
    setError(null)

    const supabase = createClient()
    const { error: updateError } = await supabase.auth.updateUser({
      data: { plan: planId, plan_status: 'active' },
    })

    if (updateError) {
      setError(updateError.message)
      setLoading(false)
      return
    }

    router.push('/onboarding/confirmed')
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex flex-col items-center px-4 py-16">
      <div className="mb-10 text-center">
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 tracking-tight">LotPilot</h1>
      </div>

      <div className="w-full max-w-md">
        <div className="mb-7">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">You&apos;re almost in.</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Review your plan and confirm below.</p>
        </div>

        {/* Summary box */}
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl px-6 py-5 mb-5 shadow-sm">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500 dark:text-gray-400">Plan</span>
              <span className="text-sm font-medium text-gray-900 dark:text-gray-100">{plan.label}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500 dark:text-gray-400">Price</span>
              <span className="text-sm font-medium text-gray-900 dark:text-gray-100">{plan.price}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500 dark:text-gray-400">Billing</span>
              <span className="text-sm text-gray-600 dark:text-gray-300">Monthly in CAD</span>
            </div>
            {plan.locked && (
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500 dark:text-gray-400">Rate lock</span>
                <span className="text-sm text-blue-600 dark:text-blue-400 font-medium">Founding rate locked 12 months</span>
              </div>
            )}
          </div>
        </div>

        {/* Stripe placeholder */}
        <div className="bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-6 py-8 mb-5 text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <svg className="w-4 h-4 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Secure payment powered by Stripe</span>
          </div>
          <p className="text-xs text-gray-400 dark:text-gray-500">Coming soon — we&apos;ll reach out to complete setup.</p>
        </div>

        {error && (
          <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800 rounded-lg px-4 py-2.5 mb-4">
            {error}
          </p>
        )}

        <button
          onClick={handleConfirm}
          disabled={loading}
          className="w-full bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 text-sm font-medium py-3 rounded-lg hover:bg-gray-700 dark:hover:bg-gray-300 transition-colors duration-150 disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M21 12a9 9 0 1 1-6.219-8.56" />
              </svg>
              Activating…
            </>
          ) : (
            'Confirm & Activate'
          )}
        </button>

        <div className="mt-4 text-center">
          <Link href="/onboarding/plan" className="text-xs text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors">
            ← Back to plan selection
          </Link>
        </div>
      </div>
    </div>
  )
}
