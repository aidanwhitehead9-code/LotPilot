'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { PRICED_RIGHT_BAND } from '@/lib/pricing/calculator'

const CONDITIONS = ['Excellent', 'Good', 'Fair'] as const
type Condition = typeof CONDITIONS[number]

const KNOWN_ISSUES = [
  'Cosmetic damage',
  'Tires near replacement',
  'Mechanical issues',
  'Brake work needed',
  'Interior wear',
  'Warning lights on dash',
]

export interface VehicleInitialData {
  year: number | null
  make: string | null
  model: string | null
  trim: string | null
  vin: string | null
  listed_price: number | null
  mileage_km: number | null
  exterior_color: string | null
  interior_color: string | null
  carfax_status: string | null
  previous_owners: number | null
  service_records: string | null
  condition: string | null
  known_issues: string[] | null
  notes: string | null
  market_price: number | null
  acquired_at: string | null
}

interface Props {
  vehicleId?: string
  initialData?: VehicleInitialData
}

function todayDateString(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function toCondition(c: string | null | undefined): Condition {
  if (!c) return 'Good'
  const cap = c.charAt(0).toUpperCase() + c.slice(1).toLowerCase()
  return (CONDITIONS as readonly string[]).includes(cap) ? (cap as Condition) : 'Good'
}

export default function VehicleForm({ vehicleId, initialData }: Props) {
  const router = useRouter()
  const isEditMode = !!vehicleId

  const [year, setYear] = useState(initialData?.year ? String(initialData.year) : '')
  const [make, setMake] = useState(initialData?.make ?? '')
  const [model, setModel] = useState(initialData?.model ?? '')
  const [trim, setTrim] = useState(initialData?.trim ?? '')
  const [vin, setVin] = useState(initialData?.vin ?? '')

  const [listedPrice, setListedPrice] = useState(
    initialData?.listed_price ? String(initialData.listed_price) : '',
  )
  const [mileageKm, setMileageKm] = useState(
    initialData?.mileage_km ? String(initialData.mileage_km) : '',
  )
  const [acquiredAt, setAcquiredAt] = useState(
    initialData?.acquired_at ? initialData.acquired_at.split('T')[0] : todayDateString(),
  )
  const [exteriorColor, setExteriorColor] = useState(initialData?.exterior_color ?? '')
  const [interior, setInterior] = useState(initialData?.interior_color ?? '')

  const [carfaxStatus, setCarfaxStatus] = useState(initialData?.carfax_status ?? 'Clean')
  const [previousOwners, setPreviousOwners] = useState(
    initialData?.previous_owners != null ? String(initialData.previous_owners) : '',
  )
  const [serviceRecords, setServiceRecords] = useState(
    initialData?.service_records ?? 'Full history',
  )

  const [condition, setCondition] = useState<Condition>(toCondition(initialData?.condition))
  const [checkedIssues, setCheckedIssues] = useState<Set<string>>(
    new Set(initialData?.known_issues ?? []),
  )

  const [notes, setNotes] = useState(initialData?.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadingMsg, setLoadingMsg] = useState('Saving…')

  const [decoding, setDecoding] = useState(false)
  const [vinMessage, setVinMessage] = useState<{ text: string; ok: boolean } | null>(null)

  async function decodeVin() {
    if (vin.length !== 17) {
      setVinMessage({ text: 'VIN must be 17 characters', ok: false })
      return
    }
    setDecoding(true)
    setVinMessage(null)
    try {
      const res = await fetch(`/api/decode-vin?vin=${encodeURIComponent(vin)}`)
      const data = await res.json()
      if (!res.ok) {
        setVinMessage({ text: data.error ?? "Couldn't decode this VIN — please enter details manually", ok: false })
        return
      }
      setYear(data.year)
      setMake(data.make)
      setModel(data.model)
      setTrim(data.trim ?? '')
      setVinMessage({ text: `Decoded: ${data.year} ${data.make} ${data.model}${data.trim ? ' ' + data.trim : ''}`, ok: true })
    } catch {
      setVinMessage({ text: "Couldn't decode this VIN — please enter details manually", ok: false })
    } finally {
      setDecoding(false)
    }
  }

  function toggleIssue(issue: string) {
    setCheckedIssues(prev => {
      const next = new Set(prev)
      if (next.has(issue)) { next.delete(issue) } else { next.add(issue) }
      return next
    })
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    const missing: string[] = []
    if (!year) missing.push('Year')
    if (!make.trim()) missing.push('Make')
    if (!model.trim()) missing.push('Model')
    if (!listedPrice) missing.push('Listed price')
    if (!acquiredAt) missing.push('Date acquired')

    if (missing.length > 0) {
      setError(`Please fill in the following required fields: ${missing.join(', ')}.`)
      return
    }

    setLoading(true)
    setLoadingMsg('Saving…')

    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      router.push('/login')
      return
    }

    const vehicleData = {
      year: parseInt(year),
      make: make.trim(),
      model: model.trim(),
      trim: trim.trim() || null,
      vin: vin.trim() || null,
      listed_price: parseInt(listedPrice),
      mileage_km: mileageKm ? parseInt(mileageKm) : null,
      exterior_color: exteriorColor || null,
      interior_color: interior || null,
      carfax_status: carfaxStatus,
      previous_owners: previousOwners ? parseInt(previousOwners) : null,
      service_records: serviceRecords,
      condition: condition.toLowerCase(),
      known_issues: Array.from(checkedIssues),
      notes: notes || null,
      acquired_at: acquiredAt,
    }

    if (isEditMode) {
      const { error: updateError } = await supabase
        .from('vehicles')
        .update(vehicleData)
        .eq('id', vehicleId)

      if (updateError) {
        setError(updateError.message)
        setLoading(false)
        return
      }

      const pricingFieldsChanged =
        parseInt(year) !== (initialData?.year ?? 0) ||
        make.trim() !== (initialData?.make ?? '') ||
        model.trim() !== (initialData?.model ?? '') ||
        (mileageKm ? parseInt(mileageKm) : null) !== (initialData?.mileage_km ?? null)

      if (pricingFieldsChanged) {
        setLoadingMsg('Recalculating market price…')
        try {
          const res = await fetch('/api/refresh-pricing', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ vehicleId }),
          })
          if (res.body) {
            const reader = res.body.getReader()
            while (true) {
              const { done } = await reader.read()
              if (done) break
            }
          }
        } catch {
          // best-effort; redirect regardless
        }
      } else {
        // Only cosmetic/price fields changed — recalculate status from existing market_price
        const existingMarketPrice = initialData?.market_price
        if (existingMarketPrice && existingMarketPrice > 0) {
          const newListedPrice = parseInt(listedPrice)
          const pct = (newListedPrice - existingMarketPrice) / existingMarketPrice
          const status = pct > PRICED_RIGHT_BAND ? 'lower' : pct < -PRICED_RIGHT_BAND ? 'raise' : 'priced_right'
          await supabase.from('vehicles').update({ status }).eq('id', vehicleId)
        }
      }

      router.push('/dashboard')
      router.refresh()
    } else {
      const { error: insertError } = await supabase.from('vehicles').insert({
        user_id: user.id,
        ...vehicleData,
      })

      if (insertError) {
        setError(insertError.message)
        setLoading(false)
        return
      }

      router.push('/dashboard')
      router.refresh()
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-8 py-10">

        <div className="mb-8">
          <h1 className="text-2xl font-semibold text-gray-900 tracking-tight">
            {isEditMode ? 'Edit vehicle' : 'Add vehicle'}
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            {isEditMode
              ? 'Update the vehicle details below.'
              : 'Enter the vehicle details to add it to your inventory.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">

          {/* Vehicle identification */}
          <section className="bg-white border border-gray-200 rounded-lg px-6 py-5">
            <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">Vehicle identification</h2>

            <div className="grid grid-cols-3 gap-4 mb-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">
                  Year <span className="text-red-400">*</span>
                </label>
                <input
                  type="number"
                  value={year}
                  onChange={e => setYear(e.target.value)}
                  placeholder="e.g. 2021"
                  min={1990}
                  max={2027}
                  className="w-full text-sm border border-gray-200 rounded-lg px-4 py-2.5 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-300"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">
                  Make <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  value={make}
                  onChange={e => setMake(e.target.value)}
                  placeholder="e.g. Toyota"
                  className="w-full text-sm border border-gray-200 rounded-lg px-4 py-2.5 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-300"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">
                  Model <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  value={model}
                  onChange={e => setModel(e.target.value)}
                  placeholder="e.g. RAV4 XLE"
                  className="w-full text-sm border border-gray-200 rounded-lg px-4 py-2.5 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-300"
                />
              </div>
            </div>

            <div className="mb-4">
              <label className="block text-xs font-medium text-gray-600 mb-1.5">Trim</label>
              <input
                type="text"
                value={trim}
                onChange={e => setTrim(e.target.value)}
                placeholder="e.g. M Sport, EX-L  (optional)"
                className="w-full text-sm border border-gray-200 rounded-lg px-4 py-2.5 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-300"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1.5">VIN</label>
              <div className="flex gap-3">
                <input
                  type="text"
                  value={vin}
                  onChange={e => { setVin(e.target.value.toUpperCase()); setVinMessage(null) }}
                  placeholder="17-character VIN"
                  maxLength={17}
                  className="flex-1 font-mono text-sm border border-gray-200 rounded-lg px-4 py-2.5 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-300"
                />
                <button
                  type="button"
                  onClick={decodeVin}
                  disabled={decoding}
                  className="shrink-0 text-sm font-medium border border-gray-200 text-gray-700 px-4 py-2.5 rounded-lg hover:bg-gray-50 transition-colors duration-150 disabled:opacity-50"
                >
                  {decoding ? 'Decoding…' : 'Decode VIN'}
                </button>
              </div>
              {vinMessage ? (
                <p className={`text-xs mt-1.5 ${vinMessage.ok ? 'text-green-600' : 'text-red-500'}`}>
                  {vinMessage.text}
                </p>
              ) : (
                <p className="text-xs text-gray-400 mt-1.5">Optional — paste a VIN to auto-fill year/make/model</p>
              )}
            </div>
          </section>

          {/* Listing details */}
          <section className="bg-white border border-gray-200 rounded-lg px-6 py-5">
            <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">Listing details</h2>
            <div className="grid grid-cols-3 gap-4 mb-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">
                  Listed price (CAD) <span className="text-red-400">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-gray-400 pointer-events-none">$</span>
                  <input
                    type="number"
                    value={listedPrice}
                    onChange={e => setListedPrice(e.target.value)}
                    placeholder="e.g. 32995"
                    min={0}
                    className="w-full text-sm border border-gray-200 rounded-lg pl-8 pr-4 py-2.5 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-300"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">Mileage (km)</label>
                <input
                  type="number"
                  value={mileageKm}
                  onChange={e => setMileageKm(e.target.value)}
                  placeholder="e.g. 42000"
                  min={0}
                  className="w-full text-sm border border-gray-200 rounded-lg px-4 py-2.5 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-300"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">
                  Date acquired <span className="text-red-400">*</span>
                </label>
                <input
                  type="date"
                  value={acquiredAt}
                  onChange={e => setAcquiredAt(e.target.value)}
                  max={todayDateString()}
                  className="w-full text-sm border border-gray-200 rounded-lg px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-300"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">Exterior color</label>
                <input
                  type="text"
                  value={exteriorColor}
                  onChange={e => setExteriorColor(e.target.value)}
                  placeholder="e.g. Pearl White"
                  className="w-full text-sm border border-gray-200 rounded-lg px-4 py-2.5 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-300"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">Interior</label>
                <input
                  type="text"
                  value={interior}
                  onChange={e => setInterior(e.target.value)}
                  placeholder="e.g. Black leather"
                  className="w-full text-sm border border-gray-200 rounded-lg px-4 py-2.5 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-300"
                />
              </div>
            </div>
          </section>

          {/* History */}
          <section className="bg-white border border-gray-200 rounded-lg px-6 py-5">
            <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">History</h2>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">Carfax status</label>
                <select
                  value={carfaxStatus}
                  onChange={e => setCarfaxStatus(e.target.value)}
                  className="w-full text-sm border border-gray-200 rounded-lg px-4 py-2.5 text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-gray-300"
                >
                  <option>Clean</option>
                  <option>Minor accident</option>
                  <option>Major accident</option>
                  <option>Branded title</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">Previous owners</label>
                <input
                  type="number"
                  value={previousOwners}
                  onChange={e => setPreviousOwners(e.target.value)}
                  min={0}
                  placeholder="e.g. 2"
                  className="w-full text-sm border border-gray-200 rounded-lg px-4 py-2.5 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-300"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">Service records</label>
                <select
                  value={serviceRecords}
                  onChange={e => setServiceRecords(e.target.value)}
                  className="w-full text-sm border border-gray-200 rounded-lg px-4 py-2.5 text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-gray-300"
                >
                  <option>Full history</option>
                  <option>Partial history</option>
                  <option>None on file</option>
                </select>
              </div>
            </div>
          </section>

          {/* Condition */}
          <section className="bg-white border border-gray-200 rounded-lg px-6 py-5">
            <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">Condition</h2>

            <div className="grid grid-cols-3 gap-3 mb-5">
              {CONDITIONS.map(c => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCondition(c)}
                  className={`rounded-lg border px-5 py-4 text-left transition-colors duration-100 ${
                    condition === c
                      ? 'border-gray-900 bg-gray-900 text-white'
                      : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <p className="font-medium text-sm">{c}</p>
                  <p className={`text-xs mt-1 ${condition === c ? 'text-gray-300' : 'text-gray-400'}`}>
                    {c === 'Excellent' && 'Like new, no visible wear'}
                    {c === 'Good' && 'Minor wear, fully functional'}
                    {c === 'Fair' && 'Visible wear or known issues'}
                  </p>
                </button>
              ))}
            </div>

            <p className="text-xs font-medium text-gray-600 mb-3">Known issues</p>
            <div className="grid grid-cols-2 gap-2.5">
              {KNOWN_ISSUES.map(issue => (
                <label key={issue} className="flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={checkedIssues.has(issue)}
                    onChange={() => toggleIssue(issue)}
                    className="w-4 h-4 rounded border-gray-300 accent-gray-900 cursor-pointer"
                  />
                  <span className="text-sm text-gray-700">{issue}</span>
                </label>
              ))}
            </div>
          </section>

          {/* Notes */}
          <section className="bg-white border border-gray-200 rounded-lg px-6 py-5">
            <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">Notes</h2>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              rows={4}
              placeholder="Any additional details about this vehicle…"
              className="w-full text-sm border border-gray-200 rounded-lg px-4 py-2.5 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-300 resize-none"
            />
          </section>

          {error && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-4 py-2.5">
              {error}
            </p>
          )}

          <div className="flex items-center justify-between pt-1 pb-6">
            <p className="text-xs text-gray-400">
              {isEditMode
                ? 'Market price will recalculate if year, make, model, or mileage changed.'
                : '⚡ Market price will calculate in ~3 seconds'}
            </p>
            <div className="flex items-center gap-3">
              <Link
                href="/dashboard"
                className="text-sm font-medium border border-gray-200 text-gray-700 px-5 py-2.5 rounded-lg hover:bg-gray-50 transition-colors duration-150"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={loading}
                className="text-sm font-medium bg-gray-900 text-white px-5 py-2.5 rounded-lg hover:bg-gray-700 transition-colors duration-150 disabled:opacity-50"
              >
                {loading ? loadingMsg : isEditMode ? 'Save changes' : 'Add to inventory'}
              </button>
            </div>
          </div>

        </form>
      </div>
  )
}
