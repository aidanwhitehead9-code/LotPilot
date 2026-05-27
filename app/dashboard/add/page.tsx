'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

type Condition = 'excellent' | 'good' | 'fair'

const KNOWN_ISSUES = [
  'Cosmetic damage (scratches, dents)',
  'Tires near replacement',
  'Mechanical issues',
  'Brake work needed',
  'Interior wear',
  'Warning lights on dash',
]

const CONDITION_DESCRIPTIONS: Record<Condition, string> = {
  excellent: 'No visible wear or issues',
  good: 'Minor wear, fully functional',
  fair: 'Noticeable wear or issues',
}

export default function AddVehiclePage() {
  const router = useRouter()
  const [condition, setCondition] = useState<Condition>('good')
  const [knownIssues, setKnownIssues] = useState<Set<string>>(new Set())

  function toggleIssue(issue: string) {
    setKnownIssues(prev => {
      const next = new Set(prev)
      if (next.has(issue)) next.delete(issue)
      else next.add(issue)
      return next
    })
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    router.push('/dashboard')
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-3xl mx-auto px-8 py-10">

        {/* Page header */}
        <div className="mb-8">
          <h1 className="text-2xl font-semibold text-gray-900 tracking-tight">Add Vehicle</h1>
          <p className="text-sm text-gray-500 mt-1">
            Enter the details of the vehicle you want to add to your inventory.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">

          {/* 1. Vehicle identification */}
          <Section title="Vehicle identification">
            <div className="flex gap-3">
              <input
                type="text"
                placeholder="17-character VIN  ·  e.g. 1HGCM82633A123456"
                maxLength={17}
                className="flex-1 font-mono text-sm border border-gray-200 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-gray-200 placeholder:text-gray-400"
              />
              <button
                type="button"
                className="px-4 py-2 text-sm font-medium text-gray-700 border border-gray-200 rounded-md bg-white hover:bg-gray-50 transition-colors whitespace-nowrap"
              >
                Decode VIN
              </button>
            </div>
            <div className="mt-3 px-4 py-3 bg-green-50 border border-green-100 rounded-md text-sm text-green-800">
              2018 BMW 5 Series 540i xDrive Sedan — matched from VIN database
            </div>
          </Section>

          {/* 2. Listing details */}
          <Section title="Listing details">
            <div className="grid grid-cols-3 gap-4">
              <Field label="Mileage (km)">
                <input type="text" placeholder="e.g. 67,000" className={inputCls} />
              </Field>
              <Field label="Exterior color">
                <input type="text" placeholder="e.g. Alpine White" className={inputCls} />
              </Field>
              <Field label="Interior">
                <input type="text" placeholder="e.g. Black leather" className={inputCls} />
              </Field>
            </div>
          </Section>

          {/* 3. History */}
          <Section title="History">
            <div className="grid grid-cols-3 gap-4">
              <Field label="Carfax status">
                <select className={selectCls}>
                  <option>Clean</option>
                  <option>Minor accident</option>
                  <option>Major accident</option>
                  <option>Branded title</option>
                </select>
              </Field>
              <Field label="Previous owners">
                <input type="number" min={0} placeholder="e.g. 2" className={inputCls} />
              </Field>
              <Field label="Service records">
                <select className={selectCls}>
                  <option>Full history</option>
                  <option>Partial history</option>
                  <option>None on file</option>
                </select>
              </Field>
            </div>
          </Section>

          {/* 4. Condition */}
          <Section title="Condition">
            {/* Radio cards */}
            <div className="grid grid-cols-3 gap-3 mb-6">
              {(['excellent', 'good', 'fair'] as Condition[]).map(c => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCondition(c)}
                  className={`border rounded-lg px-4 py-4 text-left transition-colors ${
                    condition === c
                      ? 'border-blue-400 bg-blue-50'
                      : 'border-gray-200 bg-white hover:bg-gray-50'
                  }`}
                >
                  <p className={`text-sm font-semibold capitalize ${
                    condition === c ? 'text-blue-700' : 'text-gray-900'
                  }`}>
                    {c.charAt(0).toUpperCase() + c.slice(1)}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {CONDITION_DESCRIPTIONS[c]}
                  </p>
                </button>
              ))}
            </div>

            {/* Known issues */}
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-3">
              Known issues
            </p>
            <div className="grid grid-cols-2 gap-y-2.5 gap-x-6">
              {KNOWN_ISSUES.map(issue => (
                <label key={issue} className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={knownIssues.has(issue)}
                    onChange={() => toggleIssue(issue)}
                    className="w-4 h-4 rounded border-gray-300 accent-blue-600"
                  />
                  {issue}
                </label>
              ))}
            </div>
          </Section>

          {/* 5. Notes */}
          <Section title="Notes">
            <textarea
              rows={4}
              placeholder="Any additional notes about this vehicle..."
              className="w-full text-sm border border-gray-200 rounded-md px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-gray-200 placeholder:text-gray-400 resize-none"
            />
          </Section>

          {/* Actions */}
          <div className="pt-2">
            <p className="text-xs text-gray-400 mb-4">
              ⚡ Market price will calculate in ~3 seconds
            </p>
            <div className="flex gap-3">
              <Link
                href="/dashboard"
                className="px-5 py-2.5 text-sm font-medium text-gray-700 border border-gray-200 rounded-md bg-white hover:bg-gray-50 transition-colors"
              >
                Cancel
              </Link>
              <button
                type="submit"
                className="px-5 py-2.5 text-sm font-medium text-white bg-gray-900 rounded-md hover:bg-gray-700 transition-colors"
              >
                Add to inventory
              </button>
            </div>
          </div>

        </form>
      </div>
    </div>
  )
}

// ── Shared style strings ────────────────────────────────────────────────────

const inputCls =
  'w-full text-sm border border-gray-200 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-gray-200 placeholder:text-gray-400'

const selectCls =
  'w-full text-sm border border-gray-200 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-gray-200 bg-white text-gray-900'

// ── Helper components ───────────────────────────────────────────────────────

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white border border-gray-200 rounded-lg px-6 py-5">
      <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-4">
        {title}
      </h2>
      {children}
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-500 mb-1.5">{label}</label>
      {children}
    </div>
  )
}
