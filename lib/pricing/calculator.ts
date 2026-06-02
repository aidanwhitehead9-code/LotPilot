const MILES_TO_KM = 1.60934

// ±band around market price that counts as "priced right"
// e.g. 0.03 = listed price within 97%–103% of market is green
export const PRICED_RIGHT_BAND = 0.03

// Asymmetric mileage caps:
// High-mileage penalty is larger — the market discounts heavily for worn vehicles.
// Low-mileage premium is capped lower — we don't want to pile a big bonus on top
// of a base price that already comes from US asking prices.
const MILEAGE_CAP_DOWN = 2000  // max deduction for above-average km
const MILEAGE_CAP_UP   =  750  // max premium for below-average km

export interface Adjustment {
  label: string
  amount: number
}

export interface PricingResult {
  suggestedPrice: number
  basePrice: number
  breakdown: Adjustment[]
  compCount: number
}

interface VehicleInput {
  mileage_km: number
  condition: string
  carfax_status: string
  known_issues: string[] | null
}

interface StatsInput {
  avgPrice: number
  avgMiles: number  // miles
  count: number
}

const conditionAdj: Record<string, number> = {
  excellent: 500,
  good: 0,
  fair: -1000,
}

const carfaxAdj: Record<string, number> = {
  'Clean': 0,
  'Minor accident': -1500,
  'Major accident': -3500,
  'Branded title': -5000,
}

const issuesAdj: Record<string, number> = {
  'Cosmetic damage': -400,
  'Tires near replacement': -300,
  'Mechanical issues': -1500,
  'Brake work needed': -500,
  'Interior wear': -300,
  'Warning lights on dash': -1000,
}

export function calculateMarketPrice(vehicle: VehicleInput, stats: StatsInput): PricingResult {
  const breakdown: Adjustment[] = []
  const basePrice = Math.round(stats.avgPrice)

  // 1. Mileage adjustment — convert comp avg miles → km, $0.10/km delta
  //    Asymmetric cap: -$2,000 max deduction, +$750 max premium (see constants above)
  const compAvgKm = (stats.avgMiles || 0) * MILES_TO_KM
  const deltaKm = compAvgKm - vehicle.mileage_km
  const rawMileageAdj = deltaKm * 0.10
  const mileageAmt = Math.round(
    rawMileageAdj > 0
      ? Math.min(MILEAGE_CAP_UP, rawMileageAdj)
      : Math.max(-MILEAGE_CAP_DOWN, rawMileageAdj),
  )
  const absDelta = Math.round(Math.abs(deltaKm))

  if (absDelta < 500) {
    breakdown.push({ label: 'Mileage (near average)', amount: 0 })
  } else {
    const direction = deltaKm > 0 ? 'fewer' : 'more'
    breakdown.push({ label: `Mileage (${absDelta.toLocaleString()} km ${direction} than avg)`, amount: mileageAmt })
  }

  // 2. Condition
  const condition = (vehicle.condition ?? 'good').toLowerCase()
  const condAmt = conditionAdj[condition] ?? 0
  breakdown.push({ label: `Condition (${condition})`, amount: condAmt })

  // 3. Carfax
  const carfax = vehicle.carfax_status ?? 'Clean'
  const carfaxAmt = carfaxAdj[carfax] ?? 0
  breakdown.push({ label: `Carfax (${carfax.toLowerCase()})`, amount: carfaxAmt })

  // 4. Known issues
  for (const issue of vehicle.known_issues ?? []) {
    const amt = issuesAdj[issue] ?? 0
    breakdown.push({ label: issue, amount: amt })
  }

  const total = breakdown.reduce((sum, adj) => sum + adj.amount, basePrice)
  const suggestedPrice = Math.round(total / 50) * 50

  return { suggestedPrice, basePrice, breakdown, compCount: stats.count }
}
