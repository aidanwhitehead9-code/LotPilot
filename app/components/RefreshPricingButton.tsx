'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

interface Progress {
  current: number
  total: number
}

interface Toast {
  msg: string
  error: boolean
}

export default function RefreshPricingButton() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [progress, setProgress] = useState<Progress | null>(null)
  const [stillWorking, setStillWorking] = useState(false)
  const [toast, setToast] = useState<Toast | null>(null)

  async function handleRefresh() {
    setLoading(true)
    setToast(null)
    setProgress(null)
    setStillWorking(false)

    const stillWorkingTimer = window.setTimeout(() => setStillWorking(true), 30_000)
    let finalToast: Toast | null = null
    let shouldRefresh = false

    try {
      const res = await fetch('/api/refresh-pricing', { method: 'POST' })

      if (!res.ok) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const data: any = await res.json().catch(() => ({}))
        finalToast = { msg: data.error ?? 'Refresh failed — try again', error: true }
        return
      }

      const reader = res.body?.getReader()
      if (!reader) {
        finalToast = { msg: 'Refresh failed — no response body', error: true }
        return
      }

      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''

        for (const line of lines) {
          if (!line.trim()) continue
          try {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const msg = JSON.parse(line) as any
            if (typeof msg.total === 'number') {
              setProgress({ current: 0, total: msg.total })
            }
            if (msg.progress) {
              setProgress(prev =>
                prev ? { ...prev, current: Math.min(prev.current + 1, prev.total) } : prev,
              )
            }
            if (msg.done) {
              const updated = Number(msg.updated)
              finalToast = {
                msg: `Updated ${updated} vehicle${updated !== 1 ? 's' : ''}`,
                error: false,
              }
              shouldRefresh = true
            }
          } catch {
            // ignore malformed lines
          }
        }
      }
    } catch {
      finalToast = finalToast ?? { msg: 'Refresh failed — try again', error: true }
    } finally {
      clearTimeout(stillWorkingTimer)
      setLoading(false)
      setStillWorking(false)
      setProgress(null)
      if (finalToast) {
        setToast(finalToast)
        setTimeout(() => setToast(null), 3500)
      }
      if (shouldRefresh) router.refresh()
    }
  }

  function buttonLabel() {
    if (!loading) return 'Refresh pricing'
    if (stillWorking) return 'Still working…'
    if (progress && progress.total > 0) return `Refreshing ${progress.current} of ${progress.total}…`
    return 'Refreshing…'
  }

  return (
    <div className="relative">
      <button
        onClick={handleRefresh}
        disabled={loading}
        className="inline-flex items-center gap-2 text-sm font-medium border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 px-4 py-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors duration-150 disabled:opacity-60"
      >
        {loading ? (
          <svg className="animate-spin shrink-0" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <circle cx="12" cy="12" r="10" strokeOpacity="0.2" />
            <path d="M12 2a10 10 0 0 1 10 10" strokeLinecap="round" />
          </svg>
        ) : (
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M23 4v6h-6" />
            <path d="M1 20v-6h6" />
            <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
          </svg>
        )}
        {buttonLabel()}
      </button>

      {toast && (
        <div className={`absolute top-full right-0 mt-2 whitespace-nowrap text-xs font-medium px-3 py-1.5 rounded-lg z-30 ${
          toast.error ? 'bg-red-600 text-white' : 'bg-gray-900 text-white'
        }`}>
          {toast.msg}
        </div>
      )}
    </div>
  )
}
