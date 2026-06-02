import type { Metadata } from 'next'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Inventory · LotPilot' }
import LogoutButton from '@/app/components/LogoutButton'
import RefreshPricingButton from '@/app/components/RefreshPricingButton'
import VehicleTable, { type Vehicle } from '@/app/components/VehicleTable'

export default async function DashboardPage() {
  const supabase = await createClient()

  const [{ data: { user } }, { data: vehicles }] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from('vehicles')
      .select('id, year, make, model, trim, mileage_km, listed_price, market_price, market_price_override, status, price_breakdown, created_at, acquired_at')
      .eq('status_active', true)
      .order('created_at', { ascending: false }),
  ])

  const dealershipName = user?.user_metadata?.dealership_name ?? user?.email ?? 'My Dealership'

  const list = (vehicles ?? []) as Vehicle[]
  const hasNoData   = (v: Vehicle) => v.price_breakdown !== null && 'noComps' in v.price_breakdown && !v.market_price_override
  const pricedRight = list.filter(v => v.status === 'priced_right' && !hasNoData(v)).length
  const lower       = list.filter(v => v.status === 'lower').length
  const raise       = list.filter(v => v.status === 'raise').length
  const now         = Date.now()
  const aging       = list.filter(v => v.acquired_at && (now - new Date(v.acquired_at).getTime()) / 86_400_000 >= 30).length

  return (
    <div className="max-w-5xl mx-auto px-8 py-10">

        {/* Header */}
        <div className="flex items-start justify-between mb-8">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 tracking-tight">
              {dealershipName}
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Inventory Pricing · {list.length} vehicle{list.length !== 1 ? 's' : ''}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <LogoutButton />
            <RefreshPricingButton />
            <Link
              href="/dashboard/add"
              className="inline-flex items-center gap-1.5 bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 text-sm font-medium px-4 py-2 rounded-lg hover:bg-gray-700 dark:hover:bg-gray-300 transition-colors duration-150"
            >
              + Add vehicle
            </Link>
          </div>
        </div>

        {/* Status cards */}
        <div className="grid grid-cols-4 gap-4 mb-8">
          <div className="bg-green-50 dark:bg-green-900/20 border border-green-100 dark:border-green-800/40 rounded-lg px-5 py-4">
            <p className="text-sm font-medium text-green-700 dark:text-green-400">Priced right</p>
            <p className="text-3xl font-semibold text-green-800 dark:text-green-300 mt-2">{pricedRight}</p>
          </div>
          <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-800/40 rounded-lg px-5 py-4">
            <p className="text-sm font-medium text-amber-700 dark:text-amber-400">Lower price</p>
            <p className="text-3xl font-semibold text-amber-800 dark:text-amber-300 mt-2">{lower}</p>
          </div>
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800/40 rounded-lg px-5 py-4">
            <p className="text-sm font-medium text-blue-700 dark:text-blue-400">Increase price</p>
            <p className="text-3xl font-semibold text-blue-800 dark:text-blue-300 mt-2">{raise}</p>
          </div>
          <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-800/40 rounded-lg px-5 py-4">
            <p className="text-sm font-medium text-amber-600 dark:text-amber-400">Aging (30+ days)</p>
            <p className="text-3xl font-semibold text-amber-700 dark:text-amber-300 mt-2">{aging}</p>
          </div>
        </div>

        <VehicleTable vehicles={list} />

      </div>
  )
}
