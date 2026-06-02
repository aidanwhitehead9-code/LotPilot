import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

const NHTSA = 'https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues'

export async function GET(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const vin = searchParams.get('vin')?.trim().toUpperCase()

  if (!vin || vin.length !== 17) {
    return NextResponse.json({ error: 'VIN must be 17 characters' }, { status: 400 })
  }
  // VINs only contain A-H, J-N, P, R-Z and 0-9 (I, O, Q excluded by spec)
  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) {
    return NextResponse.json({ error: 'Invalid VIN characters' }, { status: 400 })
  }

  let data: Record<string, unknown>
  try {
    const res = await fetch(`${NHTSA}/${vin}?format=json`, { cache: 'no-store' })
    if (!res.ok) {
      return NextResponse.json({ error: 'NHTSA API error' }, { status: 502 })
    }
    data = await res.json()
  } catch {
    return NextResponse.json({ error: 'Failed to reach NHTSA' }, { status: 502 })
  }

  const result = (data.Results as Record<string, string>[] | undefined)?.[0]
  if (!result) {
    return NextResponse.json({ error: 'No results from NHTSA' }, { status: 404 })
  }

  const year = result.ModelYear?.trim() ?? ''
  const make = result.Make?.trim() ?? ''
  const model = result.Model?.trim() ?? ''
  const trim =
    result.Trim?.trim() ||
    result.Series?.trim() ||
    result.BodyClass?.trim() ||
    ''

  if (!year || !make || !model) {
    return NextResponse.json({ error: 'VIN not recognized — please enter details manually' }, { status: 404 })
  }

  return NextResponse.json({ year, make, model, trim })
}
