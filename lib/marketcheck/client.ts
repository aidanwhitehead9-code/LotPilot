const MC_BASE = 'https://mc-api.marketcheck.com/v2/search/car/active'
// TODO: convert user's postal_code (stored in user.user_metadata.postal_code) to lat/lng via
// a free geocoding API (e.g. https://nominatim.openstreetmap.org/search?postalcode=L2G3Y1&country=CA&format=json)
// and use those coordinates here instead of the hardcoded Niagara defaults.
const DEFAULT_LAT = 43.16  // Niagara region (closest US dealers are within radius)
const DEFAULT_LNG = -79.25

// Minimum usable comps before we abandon a trim-filtered query and fall back
const MIN_TRIM_COMPS = 5

export interface VehicleInput {
  year: number
  make: string
  model: string
  mileage_km: number
  trim?: string  // when present, tried first; falls back to all-trims if too few results
}

export interface CompsStats {
  avgPrice: number
  medianPrice: number
  avgMiles: number  // miles (as returned by MarketCheck — USD market, US miles)
  count: number
}

export interface CompsResult {
  stats: CompsStats | null
  error?: string
}

function normalizeModel(model: string): string {
  let m = model.trim().replace(/[®™©]/g, '').replace(/\s+/g, ' ').trim()
  // Ford F-series stored without hyphen: "F150" → "F-150", "F250" → "F-250", etc.
  m = m.replace(/^F(\d{3,4})\b/i, (_, n) => `F-${n}`)
  return m
}

// Single HTTP call to MarketCheck with 1 automatic retry on 429.
// Logs rate-limit headers so quota usage is visible in server logs.
async function doFetch(
  params: URLSearchParams,
  label: string,
  signal?: AbortSignal,
): Promise<{ result: CompsResult; usableCount: number }> {
  const url = `${MC_BASE}?${params}`
  const redacted = url.replace(params.get('api_key')!, '[REDACTED]')
  console.log(`[MarketCheck] ${label} URL: ${redacted}`)

  const MAX_ATTEMPTS = 2
  let status = 0
  let rawText = ''
  let lastRes: Response | undefined

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    if (attempt > 1) {
      console.log(`[MarketCheck] ${label} waiting 1000ms before retry`)
      await new Promise(r => setTimeout(r, 1000))
    }

    lastRes = await fetch(url, { cache: 'no-store', signal })
    status = lastRes.status
    rawText = await lastRes.text()

    // Log rate-limit state on every call so we can spot quota problems in logs
    const rlRemaining = lastRes.headers.get('ratelimit-remaining')
    const rlReset     = lastRes.headers.get('ratelimit-reset-time')
    const quotaLeft   = lastRes.headers.get('quota-remaining')
    console.log(
      `[MarketCheck] ${label} status=${status}` +
      (rlRemaining !== null ? ` | per-sec remaining=${rlRemaining} resets=${rlReset}` : '') +
      (quotaLeft    !== null ? ` | monthly quota remaining=${quotaLeft}` : ''),
    )

    if (status !== 429) break  // success or non-retryable error — stop trying
    console.log(`[MarketCheck] ${label} 429 rate-limited (attempt ${attempt}/${MAX_ATTEMPTS})`)
  }

  if (status === 429) {
    console.log(`[MarketCheck] ${label} still rate-limited after ${MAX_ATTEMPTS} attempts — skipping`)
    return { result: { stats: null, error: 'Rate limited — try again in a moment' }, usableCount: 0 }
  }

  if (!lastRes!.ok) {
    console.log(`[MarketCheck] ${label} error body: ${rawText.slice(0, 500)}`)
    return { result: { stats: null, error: `MarketCheck API error: ${status}` }, usableCount: 0 }
  }

  let data: Record<string, unknown>
  try {
    data = JSON.parse(rawText)
  } catch {
    console.log(`[MarketCheck] ${label} failed to parse JSON: ${rawText.slice(0, 300)}`)
    return { result: { stats: null, error: 'Invalid JSON response from MarketCheck' }, usableCount: 0 }
  }

  const numFound = Number(data.num_found ?? 0)
  const rawListings = (data.listings as unknown[]) ?? []
  const listings = rawListings
    .map((l) => {
      const listing = l as Record<string, unknown>
      return { price: Number(listing.price), miles: Number(listing.miles) }
    })
    .filter(l => l.price > 0 && l.miles > 0)

  console.log(`[MarketCheck] ${label} num_found=${numFound}, usable=${listings.length}`)

  if (listings.length === 0) {
    console.log(`[MarketCheck] ${label} no usable listings`)
    return { result: { stats: null }, usableCount: 0 }
  }

  const apiStats = data.stats as Record<string, Record<string, number>> | undefined
  let stats: CompsStats

  if (apiStats?.price?.mean) {
    stats = {
      avgPrice: apiStats.price.mean,
      medianPrice: apiStats.price.median ?? apiStats.price.mean,
      avgMiles: apiStats.miles?.mean ?? listings.reduce((s, l) => s + l.miles, 0) / listings.length,
      count: numFound || listings.length,
    }
    console.log(`[MarketCheck] ${label} API stats — avg=$${stats.avgPrice.toFixed(0)}, avgMiles=${stats.avgMiles.toFixed(0)}, count=${stats.count}`)
  } else {
    const prices = listings.map(l => l.price)
    const miles  = listings.map(l => l.miles)
    const sorted = [...prices].sort((a, b) => a - b)
    stats = {
      avgPrice:    prices.reduce((s, p) => s + p, 0) / prices.length,
      medianPrice: sorted[Math.floor(sorted.length / 2)],
      avgMiles:    miles.reduce((s, m) => s + m, 0) / miles.length,
      count:       listings.length,
    }
    console.log(`[MarketCheck] ${label} manual stats — avg=$${stats.avgPrice.toFixed(0)}, avgMiles=${stats.avgMiles.toFixed(0)}, count=${stats.count}`)
  }

  return { result: { stats }, usableCount: listings.length }
}

export async function fetchComps(vehicle: VehicleInput, signal?: AbortSignal): Promise<CompsResult> {
  const { year, make, model, trim } = vehicle
  const normalizedModel = normalizeModel(model)
  if (normalizedModel !== model) {
    console.log(`[MarketCheck] Model normalized: "${model}" → "${normalizedModel}"`)
  }

  console.log(`[MarketCheck] Fetching comps for ${year} ${make} ${normalizedModel}${trim ? ` trim="${trim}"` : ''}`)

  const baseParams = new URLSearchParams({
    api_key: process.env.MARKETCHECK_API_KEY!,
    year: String(year),
    make,
    model: normalizedModel,
    latitude: String(DEFAULT_LAT),
    longitude: String(DEFAULT_LNG),
    radius: '100',
    rows: '30',
    stats: 'price,miles',
  })

  // Try trim-filtered query first when trim is available.
  // Falls back to all-trims if too few results.
  if (trim) {
    const trimParams = new URLSearchParams(baseParams)
    trimParams.set('trim', trim)
    try {
      const { result, usableCount } = await doFetch(trimParams, `[trim="${trim}"]`, signal)
      console.log(`[MarketCheck] Trim-filtered usable comps: ${usableCount}`)
      if (usableCount >= MIN_TRIM_COMPS) {
        console.log(`[MarketCheck] Using trim-filtered result (${usableCount} ≥ ${MIN_TRIM_COMPS})`)
        return result
      }
      console.log(`[MarketCheck] Only ${usableCount} trim-filtered comps — falling back to all-trims`)
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') throw err
      console.log(`[MarketCheck] Trim-filtered fetch failed, continuing to all-trims: ${err}`)
    }

    // Gap between back-to-back calls for the same car
    await new Promise(r => setTimeout(r, 200))
  }

  // All-trims query
  try {
    const { result, usableCount } = await doFetch(baseParams, '[all trims]', signal)
    if (trim) console.log(`[MarketCheck] All-trims fallback: ${usableCount} usable comps`)
    return result
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') throw err
    const msg = err instanceof Error ? err.message : 'Unknown error'
    console.log(`[MarketCheck] Fetch threw: ${msg}`)
    return { stats: null, error: msg }
  }
}
