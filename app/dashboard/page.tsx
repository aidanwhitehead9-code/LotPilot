import Link from 'next/link'

type Status = 'right' | 'lower' | 'raise'

interface Vehicle {
  name: string
  mileage: string
  price: string
  market: string
  action: string
  status: Status
}

const vehicles: Vehicle[] = [
  { name: '2021 Toyota RAV4 XLE',       mileage: '42k', price: '$32,995', market: '$33,100', action: 'On market',    status: 'right' },
  { name: '2019 BMW X5 xDrive40i',      mileage: '67k', price: '$41,500', market: '$38,200', action: 'Lower $3,300', status: 'lower' },
  { name: '2022 Honda Civic Sport',     mileage: '28k', price: '$24,995', market: '$24,800', action: 'On market',    status: 'right' },
  { name: '2020 Ford F-150 Lariat',     mileage: '55k', price: '$39,995', market: '$43,100', action: 'Raise $3,100', status: 'raise' },
  { name: '2018 Mercedes C300 4MATIC',  mileage: '71k', price: '$26,500', market: '$24,300', action: 'Lower $2,200', status: 'lower' },
  { name: '2023 Kia Sportage EX',       mileage: '18k', price: '$33,495', market: '$33,400', action: 'On market',    status: 'right' },
  { name: '2017 Audi A4 Quattro',       mileage: '89k', price: '$19,995', market: '$22,400', action: 'Raise $2,400', status: 'raise' },
  { name: '2021 Tesla Model 3 LR',      mileage: '36k', price: '$34,995', market: '$35,200', action: 'On market',    status: 'right' },
]

const dotColor: Record<Status, string> = {
  right: 'bg-green-500',
  lower: 'bg-amber-500',
  raise: 'bg-blue-500',
}

const actionColor: Record<Status, string> = {
  right: 'text-green-700',
  lower: 'text-amber-700',
  raise: 'text-blue-700',
}

export default function DashboardPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-5xl mx-auto px-8 py-10">

        {/* Header */}
        <div className="flex items-start justify-between mb-8">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900 tracking-tight">
              Inventory Pricing
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              8 vehicles · last scanned 12 minutes ago
            </p>
          </div>
          <Link
            href="/dashboard/add"
            className="px-4 py-2 text-sm font-medium text-white bg-gray-900 rounded-md hover:bg-gray-700 transition-colors"
          >
            + Add vehicle
          </Link>
        </div>

        {/* Status cards */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          <div className="bg-green-50 border border-green-100 rounded-lg px-5 py-4">
            <p className="text-sm font-medium text-green-700">Priced right</p>
            <p className="text-3xl font-semibold text-green-800 mt-2">4</p>
          </div>
          <div className="bg-amber-50 border border-amber-100 rounded-lg px-5 py-4">
            <p className="text-sm font-medium text-amber-700">Lower price</p>
            <p className="text-3xl font-semibold text-amber-800 mt-2">2</p>
          </div>
          <div className="bg-blue-50 border border-blue-100 rounded-lg px-5 py-4">
            <p className="text-sm font-medium text-blue-700">Increase price</p>
            <p className="text-3xl font-semibold text-blue-800 mt-2">2</p>
          </div>
        </div>

        {/* Vehicle table */}
        <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">
                  Vehicle
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">
                  Miles
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">
                  Listed price
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">
                  Market avg
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {vehicles.map((v, i) => (
                <tr key={i} className="hover:bg-gray-50 transition-colors duration-100">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor[v.status]}`} />
                      <span className="font-medium text-gray-900">{v.name}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-gray-500">{v.mileage}</td>
                  <td className="px-6 py-4 font-medium text-gray-900">{v.price}</td>
                  <td className="px-6 py-4 text-gray-500">{v.market}</td>
                  <td className={`px-6 py-4 font-medium ${actionColor[v.status]}`}>
                    {v.action}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

      </div>
    </div>
  )
}
