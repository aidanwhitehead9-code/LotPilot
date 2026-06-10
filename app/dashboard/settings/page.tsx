'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import LogoutButton from '@/app/components/LogoutButton'

const PLAN_LABELS: Record<string, { name: string; price: string }> = {
  founding: { name: 'Founding Rate', price: '$499/month CAD' },
  standard: { name: 'Standard', price: '$799/month CAD' },
  smalllot: { name: 'Small Lot', price: '$299/month CAD' },
}

interface UserMeta {
  email: string
  dealership_name: string
  postal_code: string
  plan: string | null
  plan_status: string | null
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg px-6 py-6 mb-5">
      <h2 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-5">{title}</h2>
      {children}
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-4 last:mb-0">
      <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">{label}</label>
      {children}
    </div>
  )
}

const inputCls = 'w-full text-sm border border-gray-200 dark:border-gray-700 rounded-lg px-4 py-2.5 text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-800 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-gray-300 dark:focus:ring-gray-600 disabled:bg-gray-50 dark:disabled:bg-gray-900 disabled:text-gray-400'

export default function SettingsPage() {
  const router = useRouter()
  const [meta, setMeta] = useState<UserMeta | null>(null)

  // Dealership section state
  const [dealershipName, setDealershipName] = useState('')
  const [postalCode, setPostalCode] = useState('')
  const [dealershipSaving, setDealershipSaving] = useState(false)
  const [dealershipMsg, setDealershipMsg] = useState<{ text: string; ok: boolean } | null>(null)

  // Change password state
  const [showPwForm, setShowPwForm] = useState(false)
  const [currentPw, setCurrentPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [pwSaving, setPwSaving] = useState(false)
  const [pwMsg, setPwMsg] = useState<{ text: string; ok: boolean } | null>(null)

  // Sign out all devices state
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false)
  const [signingOut, setSigningOut] = useState(false)

  // Delete account state
  const [deleteStep, setDeleteStep] = useState<'idle' | 'confirm' | 'deleting'>('idle')
  const [deleteError, setDeleteError] = useState<string | null>(null)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return
      setMeta({
        email: user.email ?? '',
        dealership_name: user.user_metadata?.dealership_name ?? '',
        postal_code: user.user_metadata?.postal_code ?? '',
        plan: user.user_metadata?.plan ?? null,
        plan_status: user.user_metadata?.plan_status ?? null,
      })
      setDealershipName(user.user_metadata?.dealership_name ?? '')
      setPostalCode(user.user_metadata?.postal_code ?? '')
    })
  }, [])

  async function saveDealership() {
    if (!meta) return
    setDealershipSaving(true)
    setDealershipMsg(null)
    const supabase = createClient()
    const { error } = await supabase.auth.updateUser({
      data: { dealership_name: dealershipName.trim(), postal_code: postalCode.trim().toUpperCase() },
    })
    setDealershipSaving(false)
    if (error) {
      setDealershipMsg({ text: error.message, ok: false })
    } else {
      setMeta(prev => prev ? { ...prev, dealership_name: dealershipName.trim(), postal_code: postalCode.trim().toUpperCase() } : prev)
      setDealershipMsg({ text: 'Saved', ok: true })
      setTimeout(() => setDealershipMsg(null), 2500)
    }
  }

  async function changePassword() {
    setPwMsg(null)
    if (!newPw || newPw.length < 6) {
      setPwMsg({ text: 'New password must be at least 6 characters', ok: false })
      return
    }
    if (newPw !== confirmPw) {
      setPwMsg({ text: 'New passwords do not match', ok: false })
      return
    }
    if (!meta?.email) return
    setPwSaving(true)

    const supabase = createClient()
    const { error: signInErr } = await supabase.auth.signInWithPassword({ email: meta.email, password: currentPw })
    if (signInErr) {
      setPwSaving(false)
      setPwMsg({ text: 'Current password is incorrect', ok: false })
      return
    }

    const { error: updateErr } = await supabase.auth.updateUser({ password: newPw })
    setPwSaving(false)
    if (updateErr) {
      setPwMsg({ text: updateErr.message, ok: false })
    } else {
      setPwMsg({ text: 'Password updated', ok: true })
      setCurrentPw(''); setNewPw(''); setConfirmPw('')
      setTimeout(() => { setPwMsg(null); setShowPwForm(false) }, 2000)
    }
  }

  async function signOutAllDevices() {
    setSigningOut(true)
    const supabase = createClient()
    await supabase.auth.signOut({ scope: 'global' })
    router.push('/login')
  }

  async function handleDeleteAccount() {
    setDeleteStep('deleting')
    setDeleteError(null)

    const res = await fetch('/api/delete-account', { method: 'POST' })
    const body = await res.json()

    if (!res.ok) {
      setDeleteError(body.error ?? 'Something went wrong. Please try again.')
      setDeleteStep('confirm')
      return
    }

    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/')
  }

  const planInfo = meta?.plan ? PLAN_LABELS[meta.plan] : null

  return (
    <div className="max-w-2xl mx-auto px-8 py-10">

      {/* Page header with Log out */}
      <div className="mb-8 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 tracking-tight">Settings</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Manage your account and dealership details.</p>
        </div>
        <LogoutButton />
      </div>

      {/* Account */}
      <Section title="Account">
        <Field label="Email">
          <input type="email" value={meta?.email ?? ''} disabled className={inputCls} />
        </Field>

        {!showPwForm ? (
          <button
            onClick={() => setShowPwForm(true)}
            className="text-sm font-medium border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 px-4 py-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors duration-150"
          >
            Change password
          </button>
        ) : (
          <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-800 space-y-3">
            <Field label="Current password">
              <input type="password" value={currentPw} onChange={e => setCurrentPw(e.target.value)} placeholder="••••••••" className={inputCls} />
            </Field>
            <Field label="New password">
              <input type="password" value={newPw} onChange={e => setNewPw(e.target.value)} placeholder="At least 6 characters" className={inputCls} />
            </Field>
            <Field label="Confirm new password">
              <input type="password" value={confirmPw} onChange={e => setConfirmPw(e.target.value)} placeholder="••••••••" className={inputCls} />
            </Field>
            {pwMsg && (
              <p className={`text-xs ${pwMsg.ok ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>{pwMsg.text}</p>
            )}
            <div className="flex items-center gap-3 pt-1">
              <button
                onClick={changePassword}
                disabled={pwSaving}
                className="text-sm font-medium bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 px-4 py-2 rounded-lg hover:bg-gray-700 dark:hover:bg-gray-300 transition-colors duration-150 disabled:opacity-50"
              >
                {pwSaving ? 'Updating…' : 'Update password'}
              </button>
              <button
                onClick={() => { setShowPwForm(false); setPwMsg(null); setCurrentPw(''); setNewPw(''); setConfirmPw('') }}
                className="text-sm text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </Section>

      {/* Dealership */}
      <Section title="Dealership">
        <Field label="Dealership name">
          <input type="text" value={dealershipName} onChange={e => setDealershipName(e.target.value)} placeholder="e.g. Metro Motors" className={inputCls} />
        </Field>
        <Field label="Postal code">
          <input
            type="text"
            value={postalCode}
            onChange={e => setPostalCode(e.target.value.toUpperCase())}
            placeholder="e.g. L2G 3Y1"
            maxLength={7}
            className={inputCls}
          />
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-1.5">Used to locate nearby market comps.</p>
        </Field>
        {dealershipMsg && (
          <p className={`text-xs mb-3 ${dealershipMsg.ok ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
            {dealershipMsg.text}
          </p>
        )}
        <button
          onClick={saveDealership}
          disabled={dealershipSaving || !meta}
          className="text-sm font-medium bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 px-4 py-2 rounded-lg hover:bg-gray-700 dark:hover:bg-gray-300 transition-colors duration-150 disabled:opacity-50"
        >
          {dealershipSaving ? 'Saving…' : 'Save'}
        </button>
      </Section>

      {/* Notifications */}
      <Section title="Notifications">
        <div className="space-y-4">
          {[
            'Email me when a car has been on the lot 60+ days',
            'Email me when a car drops more than 5% below market',
          ].map(label => (
            <div key={label} className="flex items-center justify-between">
              <span className="text-sm text-gray-700 dark:text-gray-300">{label}</span>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400 dark:text-gray-500 bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded">Coming soon</span>
                <button disabled className="relative inline-flex h-5 w-9 shrink-0 cursor-not-allowed rounded-full border-2 border-transparent bg-gray-200 dark:bg-gray-700 transition-colors duration-200 opacity-50" aria-checked="false" role="switch">
                  <span className="pointer-events-none inline-block h-4 w-4 translate-x-0 rounded-full bg-white shadow ring-0 transition duration-200" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* Manage Subscription */}
      <Section title="Manage Subscription">
        <div className="bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-700 rounded-lg px-5 py-4 mb-5">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500 dark:text-gray-400">Plan</span>
              <span className="text-sm font-medium text-gray-900 dark:text-gray-100">
                {planInfo ? planInfo.name : 'No active plan'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500 dark:text-gray-400">Price</span>
              <span className="text-sm text-gray-700 dark:text-gray-300">
                {planInfo ? planInfo.price : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500 dark:text-gray-400">Status</span>
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300 capitalize">
                {meta?.plan_status ?? '—'}
              </span>
            </div>
          </div>
        </div>

        <div>
          <button
            disabled
            className="text-sm font-medium border border-gray-200 dark:border-gray-700 text-gray-400 dark:text-gray-500 px-4 py-2 rounded-lg cursor-not-allowed opacity-60"
          >
            Manage Billing
          </button>
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-2">Billing portal coming soon.</p>
        </div>
      </Section>

      {/* Danger zone */}
      <div className="bg-white dark:bg-gray-900 border border-red-100 dark:border-red-900/40 rounded-lg px-6 py-6">
        <h2 className="text-xs font-semibold text-red-600 dark:text-red-400 uppercase tracking-wide mb-5">Danger zone</h2>

        {/* Sign out all devices */}
        {!showSignOutConfirm ? (
          <div>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
              Sign out of LotPilot on every device, including this one.
            </p>
            <button
              onClick={() => setShowSignOutConfirm(true)}
              className="text-sm font-medium border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 px-4 py-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors duration-150"
            >
              Sign out of all devices
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
              This will sign you out on all devices. Are you sure?
            </p>
            <div className="flex items-center gap-3">
              <button
                onClick={signOutAllDevices}
                disabled={signingOut}
                className="text-sm font-medium bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition-colors duration-150 disabled:opacity-50"
              >
                {signingOut ? 'Signing out…' : 'Confirm sign out'}
              </button>
              <button
                onClick={() => setShowSignOutConfirm(false)}
                className="text-sm text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Delete account */}
        <div className="border-t border-red-100 dark:border-red-900/40 mt-5 pt-5">
          {deleteStep === 'idle' && (
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
                Permanently delete your account and all associated data.
              </p>
              <button
                onClick={() => setDeleteStep('confirm')}
                className="text-sm font-medium bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition-colors duration-150"
              >
                Delete account
              </button>
            </div>
          )}

          {(deleteStep === 'confirm' || deleteStep === 'deleting') && (
            <div className="space-y-3">
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg px-4 py-3">
                <p className="text-sm text-red-700 dark:text-red-300">
                  This will permanently delete your account and all vehicles. This cannot be undone.
                </p>
              </div>
              {deleteError && (
                <p className="text-xs text-red-600 dark:text-red-400">{deleteError}</p>
              )}
              <div className="flex items-center gap-3">
                <button
                  onClick={handleDeleteAccount}
                  disabled={deleteStep === 'deleting'}
                  className="inline-flex items-center gap-2 text-sm font-medium bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition-colors duration-150 disabled:opacity-50"
                >
                  {deleteStep === 'deleting' ? (
                    <>
                      <svg className="animate-spin w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                      </svg>
                      Deleting…
                    </>
                  ) : (
                    'Yes, delete my account'
                  )}
                </button>
                <button
                  onClick={() => { setDeleteStep('idle'); setDeleteError(null) }}
                  disabled={deleteStep === 'deleting'}
                  className="text-sm text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

    </div>
  )
}
