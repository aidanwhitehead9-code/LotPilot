import Link from 'next/link'

export const metadata = { title: "You're in · LotPilot" }

export default function ConfirmedPage() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm text-center">
        <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 tracking-tight mb-10">LotPilot</p>

        <div className="mx-auto mb-6 w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
          <svg className="w-8 h-8 text-green-600 dark:text-green-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </div>

        <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-3">You&apos;re in.</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed mb-8">
          Your LotPilot account is active. We&apos;ll be in touch about billing shortly.
        </p>

        <Link
          href="/dashboard"
          className="inline-block w-full bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 text-sm font-medium py-3 rounded-lg hover:bg-gray-700 dark:hover:bg-gray-300 transition-colors duration-150"
        >
          Go to Dashboard
        </Link>
      </div>
    </div>
  )
}
