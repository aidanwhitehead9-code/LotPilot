import type { Metadata } from 'next'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Sold · LotPilot' }

interface SoldVehicle {
  id: string
  year: number | null
  make: string | null
  model: string | null
  trim: string | null
  mileage_km: number | null
  listed_price: number | null
  sold_at: string | null
  acquired_at: string | null
}

function vehicleName(v: SoldVehicle): string {
  const parts = [v.year, v.make, v.model, v.trim].filter(Boolean)
  return parts.length ? parts.join(' ') : 'Unknown vehicle'
}

function formatMileage(km: number | null): string {
  if (!km) return '—'
  return km >= 1000 ? `${Math.round(km / 1000)}k km` : `${km} km`
}

function formatPrice(p: number | null): string {
  if (p == null) return '—'
  return `$${p.toLocaleString()}`
}

function formatSoldDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-CA', { year: 'numeric', month: 'short', day: 'numeric' })
}

function daysOnLot(acquired: string | null, sold: string | null): number | null {
  if (!acquired || !sold) return null
  return Math.max(0, Math.floor((new Date(sold).getTime() - new Date(acquired).getTime()) / 86_400_000))
}

export default async function SoldPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: rawVehicles } = await supabase
    .from('vehicles')
    .select('id, year, make, model, trim, mileage_km, listed_price, sold_at, acquired_at')
    .eq('user_id', user!.id)
    .eq('status_active', false)
    .order('sold_at', { ascending: false })

  const vehicles = (rawVehicles ?? []) as SoldVehicle[]

  const now = new Date()
  const thisMonth = vehicles.filter(v => {
    if (!v.sold_at) return false
    const d = new Date(v.sold_at)
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
  }).length

  const lotDays = vehicles
    .map(v => daysOnLot(v.acquired_at, v.sold_at))
    .filter((d): d is number => d !== null)
  const avgDays = lotDays.length
    ? Math.round(lotDays.reduce((s, d) => s + d, 0) / lotDays.length)
    : null

  return (
    <div className="max-w-5xl mx-auto px-8 py-10">

      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 tracking-tight">Sold inventory</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          {vehicles.length} vehicle{vehicles.length !== 1 ? 's' : ''} sold all time
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg px-5 py-4">
          <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Total sold</p>
          <p className="text-3xl font-semibold text-gray-900 dark:text-gray-100 mt-2">{vehicles.length}</p>
        </div>
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg px-5 py-4">
          <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Sold this month</p>
          <p className="text-3xl font-semibold text-gray-900 dark:text-gray-100 mt-2">{thisMonth}</p>
        </div>
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg px-5 py-4">
          <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Avg days on lot</p>
          <p className="text-3xl font-semibold text-gray-900 dark:text-gray-100 mt-2">
            {avgDays !== null ? avgDays : '—'}
          </p>
        </div>
      </div>

      {vehicles.length === 0 ? (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg px-8 py-20 text-center">
          <p className="text-gray-400 dark:text-gray-500 text-sm">
            No sales recorded yet. When you mark a vehicle as sold from your inventory, it&apos;ll appear here.
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800">
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Vehicle</th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Mileage</th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Listed price</th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Sold date</th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Days on lot</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {vehicles.map(v => {
                const days = daysOnLot(v.acquired_at, v.sold_at)
                return (
                  <tr key={v.id} className="hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors duration-100">
                    <td className="px-6 py-4 font-medium text-gray-900 dark:text-gray-100">{vehicleName(v)}</td>
                    <td className="px-6 py-4 text-gray-500 dark:text-gray-400">{formatMileage(v.mileage_km)}</td>
                    <td className="px-6 py-4 font-medium text-gray-900 dark:text-gray-200">{formatPrice(v.listed_price)}</td>
                    <td className="px-6 py-4 text-gray-500 dark:text-gray-400">{formatSoldDate(v.sold_at)}</td>
                    <td className="px-6 py-4 text-gray-500 dark:text-gray-400 tabular-nums">{days ?? '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
