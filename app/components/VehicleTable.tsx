'use client'

import Link from 'next/link'
import { Fragment, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export type VehicleStatus = 'priced_right' | 'lower' | 'raise'

type BreakdownRow = { label: string; amount: number }

type PriceBreakdown =
  | { noComps: true }
  | { manualOverride: true }
  | { basePrice: number; suggestedPrice: number; compCount: number; breakdown: BreakdownRow[] }

export interface Vehicle {
  id: string
  year: number | null
  make: string | null
  model: string | null
  trim: string | null
  mileage_km: number | null
  listed_price: number | null
  market_price: number | null
  market_price_override: number | null
  status: VehicleStatus
  price_breakdown: PriceBreakdown | null
  created_at: string | null
  acquired_at: string | null
}

const dotColor: Record<VehicleStatus, string> = {
  priced_right: 'bg-green-500',
  lower: 'bg-amber-500',
  raise: 'bg-blue-500',
}

const actionColor: Record<VehicleStatus, string> = {
  priced_right: 'text-green-700',
  lower: 'text-amber-700',
  raise: 'text-blue-700',
}

function vehicleName(v: Vehicle): string {
  const parts = [v.year, v.make, v.model, v.trim].filter(Boolean)
  return parts.length ? parts.join(' ') : 'Unknown vehicle'
}

function formatMileage(km: number | null): string {
  if (!km) return '—'
  return km >= 1000 ? `${Math.round(km / 1000)}k` : `${km}`
}

function formatPrice(p: number | null | undefined): string {
  if (p == null) return '—'
  return `$${Math.abs(p).toLocaleString()}`
}

function formatAdj(amount: number): string {
  if (amount === 0) return 'no adjustment'
  const abs = `$${Math.abs(amount).toLocaleString()}`
  return amount > 0 ? `+${abs}` : `−${abs}`
}

function daysOnLot(acquiredAt: string | null): number {
  if (!acquiredAt) return 0
  return Math.floor((Date.now() - new Date(acquiredAt).getTime()) / 86_400_000)
}

function daysColor(days: number): string {
  if (days >= 60) return 'text-red-500'
  if (days >= 30) return 'text-amber-500'
  return 'text-gray-500'
}

// No comps from MarketCheck and no manual override set yet
function isNoData(v: Vehicle): boolean {
  const bd = v.price_breakdown
  return bd !== null && 'noComps' in bd && !v.market_price_override
}

function getActionLabel(v: Vehicle): string {
  if (isNoData(v)) return '—'
  if (v.market_price !== null && v.listed_price !== null) {
    const diff = Math.abs(v.listed_price - v.market_price)
    if (v.status === 'lower') return `Lower $${diff.toLocaleString()}`
    if (v.status === 'raise') return `Raise $${diff.toLocaleString()}`
  }
  if (v.status === 'priced_right') return 'On market'
  if (v.status === 'lower') return 'Lower price'
  return 'Raise price'
}

function isFullBreakdown(bd: PriceBreakdown | null): bd is Extract<PriceBreakdown, { basePrice: number }> {
  return bd !== null && 'basePrice' in bd
}

interface MenuState {
  vehicle: Vehicle
  pos: { top: number; right: number }
}

interface ConfirmState {
  type: 'sold' | 'delete'
  vehicle: Vehicle
}

export default function VehicleTable({ vehicles }: { vehicles: Vehicle[] }) {
  const router = useRouter()
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [openMenu, setOpenMenu] = useState<MenuState | null>(null)
  const [confirm, setConfirm] = useState<ConfirmState | null>(null)
  const [mutating, setMutating] = useState(false)
  // Inline "Set target" cell state
  const [editingTargetId, setEditingTargetId] = useState<string | null>(null)
  const [targetDraft, setTargetDraft] = useState('')
  // Expanded-row override state (for vehicles that already have manualOverride)
  const [overrideValues, setOverrideValues] = useState<Record<string, string>>({})
  const [savingOverride, setSavingOverride] = useState<Record<string, boolean>>({})

  function toggleExpand(id: string) {
    setExpandedId(prev => (prev === id ? null : id))
  }

  function handleMenuOpen(vehicle: Vehicle, e: React.MouseEvent<HTMLButtonElement>) {
    e.stopPropagation()
    const rect = e.currentTarget.getBoundingClientRect()
    setOpenMenu({
      vehicle,
      pos: { top: rect.bottom + 4, right: window.innerWidth - rect.right },
    })
  }

  async function handleSold() {
    if (!confirm) return
    setMutating(true)
    const supabase = createClient()
    await supabase
      .from('vehicles')
      .update({ status_active: false, sold_at: new Date().toISOString() })
      .eq('id', confirm.vehicle.id)
    setConfirm(null)
    setMutating(false)
    router.refresh()
  }

  async function handleDelete() {
    if (!confirm) return
    setMutating(true)
    const supabase = createClient()
    await supabase.from('vehicles').delete().eq('id', confirm.vehicle.id)
    setConfirm(null)
    setMutating(false)
    router.refresh()
  }

  async function saveManualPrice(vehicleId: string, price: number, listedPrice: number | null) {
    setSavingOverride(prev => ({ ...prev, [vehicleId]: true }))

    let newStatus: VehicleStatus = 'priced_right'
    if (listedPrice && price > 0) {
      const pct = (listedPrice - price) / price
      if (pct > 0.03) newStatus = 'lower'
      else if (pct < -0.03) newStatus = 'raise'
    }

    const supabase = createClient()
    await supabase
      .from('vehicles')
      .update({
        market_price_override: price,
        market_price: price,
        status: newStatus,
        price_breakdown: { manualOverride: true },
      })
      .eq('id', vehicleId)

    setSavingOverride(prev => ({ ...prev, [vehicleId]: false }))
    router.refresh()
  }

  async function handleSaveTarget(v: Vehicle) {
    const price = parseInt(targetDraft, 10)
    if (isNaN(price) || price <= 0) return
    setEditingTargetId(null)
    setTargetDraft('')
    await saveManualPrice(v.id, price, v.listed_price)
  }

  async function handleSaveOverride(v: Vehicle) {
    const price = parseInt(overrideValues[v.id] ?? '', 10)
    if (isNaN(price) || price <= 0) return
    setOverrideValues(prev => ({ ...prev, [v.id]: '' }))
    await saveManualPrice(v.id, price, v.listed_price)
  }

  if (vehicles.length === 0) {
    return (
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg px-8 py-20 text-center">
        <p className="text-gray-400 dark:text-gray-500 text-sm mb-5">No vehicles in your inventory yet.</p>
        <Link
          href="/dashboard/add"
          className="inline-flex items-center gap-1.5 bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 text-sm font-medium px-4 py-2 rounded-lg hover:bg-gray-700 dark:hover:bg-gray-300 transition-colors duration-150"
        >
          + Add your first vehicle
        </Link>
      </div>
    )
  }

  return (
    <>
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800">
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Vehicle</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Miles</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Listed price</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Market avg</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Days</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Action</th>
              <th className="w-12" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
            {vehicles.map(v => (
              <Fragment key={v.id}>
                {/* Main row */}
                <tr
                  onClick={() => toggleExpand(v.id)}
                  className="hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors duration-100 cursor-pointer"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${isNoData(v) ? 'bg-gray-300' : dotColor[v.status]}`} />
                      <span className="font-medium text-gray-900 dark:text-gray-100">{vehicleName(v)}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-gray-500 dark:text-gray-400">{formatMileage(v.mileage_km)}</td>
                  <td className="px-6 py-4 font-medium text-gray-900 dark:text-gray-200">{formatPrice(v.listed_price)}</td>

                  {/* Market avg cell — no-data shows "Set target" inline input */}
                  <td className="px-6 py-4 text-gray-500 dark:text-gray-400">
                    {isNoData(v) ? (
                      editingTargetId === v.id ? (
                        <span className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                          <span className="relative">
                            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-gray-400">$</span>
                            <input
                              autoFocus
                              type="number"
                              value={targetDraft}
                              onChange={e => setTargetDraft(e.target.value)}
                              onKeyDown={e => {
                                if (e.key === 'Enter') handleSaveTarget(v)
                                if (e.key === 'Escape') setEditingTargetId(null)
                              }}
                              className="pl-5 pr-1.5 py-1 text-xs border border-gray-300 dark:border-gray-600 rounded w-24 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-1 focus:ring-gray-400 dark:focus:ring-gray-500"
                            />
                          </span>
                          <button
                            onClick={() => handleSaveTarget(v)}
                            disabled={savingOverride[v.id]}
                            className="text-xs font-medium text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-600 px-2 py-1 rounded hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors duration-100 disabled:opacity-50"
                          >
                            {savingOverride[v.id] ? '…' : 'Save'}
                          </button>
                          <button
                            onClick={() => setEditingTargetId(null)}
                            className="text-xs text-gray-300 dark:text-gray-600 hover:text-gray-500 dark:hover:text-gray-400 px-1"
                          >
                            ✕
                          </button>
                        </span>
                      ) : (
                        <button
                          onClick={e => { e.stopPropagation(); setEditingTargetId(v.id); setTargetDraft('') }}
                          className="text-xs font-medium text-blue-500 hover:text-blue-700 hover:underline"
                        >
                          Set target
                        </button>
                      )
                    ) : v.market_price_override ? (
                      <span className="flex items-center gap-1.5">
                        {formatPrice(v.market_price)}
                        <span className="text-[10px] bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400 px-1.5 py-0.5 rounded">manual</span>
                      </span>
                    ) : (
                      formatPrice(v.market_price)
                    )}
                  </td>

                  <td className={`px-4 py-4 font-medium tabular-nums ${daysColor(daysOnLot(v.acquired_at))}`}>
                    {daysOnLot(v.acquired_at)}
                  </td>
                  <td className={`px-6 py-4 font-medium ${isNoData(v) ? 'text-gray-300 dark:text-gray-600' : actionColor[v.status]}`}>
                    {getActionLabel(v)}
                  </td>
                  <td className="pr-3 py-4 text-right">
                    <button
                      onClick={e => handleMenuOpen(v, e)}
                      className="p-1.5 rounded text-gray-300 dark:text-gray-600 hover:text-gray-500 dark:hover:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors duration-100"
                      aria-label="Open menu"
                    >
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
                        <circle cx="2" cy="8" r="1.5" />
                        <circle cx="8" cy="8" r="1.5" />
                        <circle cx="14" cy="8" r="1.5" />
                      </svg>
                    </button>
                  </td>
                </tr>

                {/* Expandable breakdown panel */}
                {expandedId === v.id && (
                  <tr>
                    <td colSpan={7} className="bg-gray-50 dark:bg-gray-800 border-b border-gray-100 dark:border-gray-700">
                      <div className="px-8 py-4">
                        {isFullBreakdown(v.price_breakdown) ? (
                          <div className="flex gap-10">
                            <div className="flex-1 min-w-0">
                              <div className="flex justify-between items-center text-xs pb-2.5 mb-2.5 border-b border-gray-200 dark:border-gray-700">
                                <span className="text-gray-400 dark:text-gray-500">
                                  Base price
                                  <span className="ml-1.5 text-gray-300 dark:text-gray-600">· {v.price_breakdown.compCount} comps</span>
                                </span>
                                <span className="font-medium text-gray-700 dark:text-gray-300">{formatPrice(v.price_breakdown.basePrice)}</span>
                              </div>
                              <div className="space-y-1.5">
                                {v.price_breakdown.breakdown.map((adj, i) => (
                                  <div key={i} className="flex justify-between items-center text-xs">
                                    <span className="text-gray-500 dark:text-gray-400">{adj.label}</span>
                                    <span className={
                                      adj.amount > 0 ? 'text-green-600 font-medium' :
                                      adj.amount < 0 ? 'text-red-500 font-medium' :
                                      'text-gray-400'
                                    }>
                                      {formatAdj(adj.amount)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                            <div className="w-52 shrink-0 border-l border-gray-200 dark:border-gray-700 pl-8 space-y-2">
                              <div className="flex justify-between text-xs">
                                <span className="text-gray-500 dark:text-gray-400">Suggested price</span>
                                <span className="font-semibold text-gray-900 dark:text-gray-100">{formatPrice(v.price_breakdown.suggestedPrice)}</span>
                              </div>
                              <div className="flex justify-between text-xs">
                                <span className="text-gray-500 dark:text-gray-400">Your listed price</span>
                                <span className="font-medium text-gray-700 dark:text-gray-300">{formatPrice(v.listed_price)}</span>
                              </div>
                              {v.listed_price && (
                                <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
                                  {v.status === 'priced_right' && (
                                    <p className="text-xs font-medium text-green-700">Priced right</p>
                                  )}
                                  {v.status === 'lower' && (
                                    <p className="text-xs font-medium text-amber-700">
                                      Listed {formatPrice(v.listed_price - v.price_breakdown.suggestedPrice)} above market
                                    </p>
                                  )}
                                  {v.status === 'raise' && (
                                    <p className="text-xs font-medium text-blue-700">
                                      Could raise by {formatPrice(v.price_breakdown.suggestedPrice - v.listed_price)}
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                        ) : v.price_breakdown && 'noComps' in v.price_breakdown ? (
                          <div className="space-y-3">
                            <p className="text-xs text-gray-400">
                              No comparable listings found nearby. Set a target price to start tracking this vehicle.
                            </p>
                            <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                              <span className="text-xs text-gray-500 shrink-0">Target price</span>
                              <div className="relative">
                                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400">$</span>
                                <input
                                  type="number"
                                  placeholder="0"
                                  value={overrideValues[v.id] ?? ''}
                                  onChange={e => setOverrideValues(prev => ({ ...prev, [v.id]: e.target.value }))}
                                  onKeyDown={e => { if (e.key === 'Enter') handleSaveOverride(v) }}
                                  className="pl-6 pr-2 py-1.5 text-xs border border-gray-200 dark:border-gray-600 rounded w-28 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-1 focus:ring-gray-300 dark:focus:ring-gray-500"
                                />
                              </div>
                              <button
                                onClick={e => { e.stopPropagation(); handleSaveOverride(v) }}
                                disabled={savingOverride[v.id]}
                                className="text-xs font-medium text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-600 px-3 py-1.5 rounded hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors duration-100 disabled:opacity-50"
                              >
                                {savingOverride[v.id] ? 'Saving…' : 'Save'}
                              </button>
                            </div>
                          </div>

                        ) : v.price_breakdown && 'manualOverride' in v.price_breakdown ? (
                          <div className="space-y-3">
                            <p className="text-xs text-gray-400">
                              Target price manually set to <span className="font-medium text-gray-600 dark:text-gray-400">{formatPrice(v.market_price)}</span>. Update below to change it.
                            </p>
                            <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                              <span className="text-xs text-gray-500 shrink-0">New target</span>
                              <div className="relative">
                                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400">$</span>
                                <input
                                  type="number"
                                  placeholder={v.market_price_override ? String(v.market_price_override) : '0'}
                                  value={overrideValues[v.id] ?? ''}
                                  onChange={e => setOverrideValues(prev => ({ ...prev, [v.id]: e.target.value }))}
                                  onKeyDown={e => { if (e.key === 'Enter') handleSaveOverride(v) }}
                                  className="pl-6 pr-2 py-1.5 text-xs border border-gray-200 dark:border-gray-600 rounded w-28 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-1 focus:ring-gray-300 dark:focus:ring-gray-500"
                                />
                              </div>
                              <button
                                onClick={e => { e.stopPropagation(); handleSaveOverride(v) }}
                                disabled={savingOverride[v.id]}
                                className="text-xs font-medium text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-600 px-3 py-1.5 rounded hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors duration-100 disabled:opacity-50"
                              >
                                {savingOverride[v.id] ? 'Saving…' : 'Update'}
                              </button>
                            </div>
                          </div>

                        ) : (
                          <p className="text-xs text-gray-400">
                            Click <span className="font-medium text-gray-600 dark:text-gray-400">Refresh pricing</span> to calculate market data for this vehicle.
                          </p>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      {/* Dropdown — fixed so it escapes the table's overflow:hidden */}
      {openMenu && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpenMenu(null)} />
          <div
            className="fixed z-20 w-44 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg py-1 shadow-sm"
            style={{ top: openMenu.pos.top, right: openMenu.pos.right }}
          >
            <Link
              href={`/dashboard/edit/${openMenu.vehicle.id}`}
              onClick={() => setOpenMenu(null)}
              className="w-full text-left px-4 py-2.5 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors duration-100 block"
            >
              Edit
            </Link>
            <button
              onClick={() => { setOpenMenu(null); setConfirm({ type: 'sold', vehicle: openMenu.vehicle }) }}
              className="w-full text-left px-4 py-2.5 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors duration-100"
            >
              Mark as sold
            </button>
            <button
              onClick={() => { setOpenMenu(null); setConfirm({ type: 'delete', vehicle: openMenu.vehicle }) }}
              className="w-full text-left px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors duration-100"
            >
              Delete
            </button>
          </div>
        </>
      )}

      {/* Confirmation modal */}
      {confirm && (
        <div className="fixed inset-0 bg-black/20 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg px-6 py-5 max-w-sm w-full">
            {confirm.type === 'sold' ? (
              <>
                <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-2">Mark as sold?</p>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                  <span className="font-medium text-gray-700 dark:text-gray-300">{vehicleName(confirm.vehicle)}</span> will be
                  removed from your active inventory.
                </p>
                <div className="flex justify-end gap-3">
                  <button onClick={() => setConfirm(null)} disabled={mutating}
                    className="text-sm font-medium border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 px-4 py-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors duration-150 disabled:opacity-50">
                    Cancel
                  </button>
                  <button onClick={handleSold} disabled={mutating}
                    className="text-sm font-medium bg-gray-900 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition-colors duration-150 disabled:opacity-50">
                    {mutating ? 'Saving…' : 'Confirm'}
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-2">Delete permanently?</p>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                  <span className="font-medium text-gray-700 dark:text-gray-300">{vehicleName(confirm.vehicle)}</span> will be
                  permanently deleted. This cannot be undone.
                </p>
                <div className="flex justify-end gap-3">
                  <button onClick={() => setConfirm(null)} disabled={mutating}
                    className="text-sm font-medium border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 px-4 py-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors duration-150 disabled:opacity-50">
                    Cancel
                  </button>
                  <button onClick={handleDelete} disabled={mutating}
                    className="text-sm font-medium bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition-colors duration-150 disabled:opacity-50">
                    {mutating ? 'Deleting…' : 'Delete'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
}
