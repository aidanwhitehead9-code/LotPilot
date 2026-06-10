import Link from 'next/link'

export const metadata = { title: 'Choose a Plan · LotPilot' }

const plans = [
  {
    id: 'founding',
    name: 'Founding Rate',
    price: '$499',
    period: '/month CAD',
    tagline: 'Locked for 12 months',
    features: [
      'For lots with 30–200 cars',
      'Rate locked for 12 months',
      'Full platform access',
      'Priority support',
    ],
    badge: 'Most Popular',
    note: 'First 10 dealers only',
    featured: true,
  },
  {
    id: 'standard',
    name: 'Standard',
    price: '$799',
    period: '/month CAD',
    tagline: 'Full access, no lock-in',
    features: [
      'For lots of any size',
      'Full platform access',
      'Real-time market pricing',
      'Cancel anytime',
    ],
    featured: false,
  },
  {
    id: 'smalllot',
    name: 'Small Lot',
    price: '$299',
    period: '/month CAD',
    tagline: 'For lots under 50 cars',
    features: [
      'Up to 50 vehicles',
      'Full platform access',
      'Real-time market pricing',
      'Cancel anytime',
    ],
    featured: false,
  },
]

export default function PlanPage() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex flex-col items-center px-4 py-16">
      {/* Wordmark */}
      <div className="mb-12 text-center">
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 tracking-tight">
          LotPilot
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Choose the plan that fits your lot
        </p>
      </div>

      {/* Plan cards */}
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-3 gap-5 items-start">
        {plans.map((plan) => (
          <div
            key={plan.id}
            className={[
              'relative flex flex-col rounded-xl px-6 py-7',
              plan.featured
                ? 'bg-white dark:bg-gray-900 border-2 border-blue-500 dark:border-blue-400 shadow-lg'
                : 'bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 shadow-sm',
            ].join(' ')}
          >
            {plan.badge && (
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-blue-500 text-white text-xs font-semibold px-3 py-1 rounded-full whitespace-nowrap">
                {plan.badge}
              </span>
            )}

            <div className="mb-5">
              <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">
                {plan.name}
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{plan.tagline}</p>
            </div>

            <div className="mb-6">
              <span className="text-4xl font-bold text-gray-900 dark:text-gray-100">{plan.price}</span>
              <span className="text-sm text-gray-500 dark:text-gray-400 ml-1">{plan.period}</span>
            </div>

            <ul className="flex-1 space-y-2.5 mb-7">
              {plan.features.map((f) => (
                <li key={f} className="flex items-start gap-2 text-sm text-gray-600 dark:text-gray-300">
                  <svg className="w-4 h-4 mt-0.5 shrink-0 text-blue-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  {f}
                </li>
              ))}
            </ul>

            {plan.note && (
              <p className="text-xs text-blue-600 dark:text-blue-400 font-medium mb-3">{plan.note}</p>
            )}

            <Link
              href={`/onboarding/checkout?plan=${plan.id}`}
              className={[
                'block text-center text-sm font-medium py-2.5 rounded-lg transition-colors duration-150',
                plan.featured
                  ? 'bg-blue-600 text-white hover:bg-blue-700'
                  : 'bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-gray-300',
              ].join(' ')}
            >
              {plan.id === 'founding' && 'Choose Founding Rate'}
              {plan.id === 'standard' && 'Choose Standard'}
              {plan.id === 'smalllot' && 'Choose Small Lot'}
            </Link>
          </div>
        ))}
      </div>

      <p className="mt-8 text-xs text-gray-400 dark:text-gray-500">
        No credit card charged yet — you&apos;ll confirm on the next screen.
      </p>
    </div>
  )
}
