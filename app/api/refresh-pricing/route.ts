import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { fetchComps } from '@/lib/marketcheck/client'
import { calculateMarketPrice, PRICED_RIGHT_BAND } from '@/lib/pricing/calculator'

export const maxDuration = 60

// MarketCheck returns USD prices from the US market. Multiply by this to get CAD.
// Update when the rate drifts significantly (check xe.com).
const USD_TO_CAD = 1.38

// Temporary bridge factor: US dealer asking prices run ~15-20% above what comparable
// Canadian vehicles actually sell for (US market premium + asking vs. transacted price gap).
// Multiply AFTER the FX conversion. Tune this constant as you gather real-world feedback.
// TODO: replace with Canadian comp data when upgrading to MarketCheck paid tier.
const CANADIAN_MARKET_ADJUSTMENT = 0.85

export async function POST(request: Request) {
  const supabase = await createClient()

  // ── Auth ──────────────────────────────────────────────────────────────────
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  console.log('[refresh-pricing] auth user:', user?.id ?? 'NONE', authError ? `error: ${authError.message}` : '')
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await request.json().catch(() => ({})) as { vehicleId?: string }
  const targetVehicleId = body.vehicleId ?? null
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
  if (targetVehicleId && !UUID_RE.test(targetVehicleId)) {
    return NextResponse.json({ error: 'Invalid vehicleId' }, { status: 400 })
  }

  // ── Fetch active vehicles ──────────────────────────────────────────────────
  const baseQuery = supabase
    .from('vehicles')
    .select('id, year, make, model, trim, mileage_km, condition, carfax_status, known_issues, listed_price, market_price_override')
    .eq('user_id', user.id)
    .eq('status_active', true)

  const { data: vehicles, error: fetchError } = await (
    targetVehicleId ? baseQuery.eq('id', targetVehicleId) : baseQuery
  )

  console.log('[refresh-pricing] vehicles fetched:', vehicles?.length ?? 0, fetchError ? `error: ${fetchError.message}` : '')

  if (fetchError) {
    return NextResponse.json({ error: fetchError.message }, { status: 500 })
  }

  const encoder = new TextEncoder()
  const total = vehicles?.length ?? 0

  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: object) =>
        controller.enqueue(encoder.encode(JSON.stringify(data) + '\n'))

      send({ total })

      if (!total) {
        send({ done: true, updated: 0, total: 0 })
        controller.close()
        return
      }

      let updatedCount = 0

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const processVehicle = async (v: any) => {

        const tag = `[refresh-pricing] ${v.year} ${v.make} ${v.model} (id: ${v.id})`

        if (!v.year || !v.make || !v.model) {
          console.log(`${tag} — skipped: missing year/make/model`)
          send({ progress: 1 })
          return
        }

        if (v.market_price_override) {
          console.log(`${tag} — skipped: manual override $${v.market_price_override}`)
          send({ progress: 1 })
          return
        }

        // ── MarketCheck with 10s per-vehicle timeout ─────────────────────────
        const abortCtrl = new AbortController()
        const timeoutId = setTimeout(() => abortCtrl.abort(), 10_000)

        let comps
        try {
          comps = await fetchComps(
            { year: v.year, make: v.make, model: v.model, mileage_km: v.mileage_km ?? 0, trim: v.trim ?? undefined },
            abortCtrl.signal,
          )
        } catch (err) {
          clearTimeout(timeoutId)
          const isTimeout = err instanceof Error && err.name === 'AbortError'
          console.log(`${tag} — ${isTimeout ? 'MarketCheck timed out after 10s' : `fetch threw: ${err}`}`)
          send({ progress: 1 })
          return
        }
        clearTimeout(timeoutId)

        console.log(`${tag} — comps: stats=${JSON.stringify(comps.stats)}, error=${comps.error ?? 'none'}`)

        if (!comps.stats) {
          const { data: noCompsRows, error: noCompsErr } = await supabase
            .from('vehicles')
            .update({ market_price: null, status: 'priced_right', price_breakdown: { noComps: true } })
            .eq('id', v.id)
            .select('id')
          if (noCompsErr) {
            console.log(`${tag} — no-comps DB write FAILED: ${noCompsErr.message}`)
          } else if (!noCompsRows?.length) {
            console.log(`${tag} — no-comps DB write matched 0 rows — RLS blocking or wrong user?`)
          } else {
            console.log(`${tag} — no-comps DB write ok`)
          }
          send({ progress: 1 })
          return
        }

        // ── USD → CAD + market adjustment ──────────────────────────────────
        const adjustedAvg = comps.stats.avgPrice * USD_TO_CAD * CANADIAN_MARKET_ADJUSTMENT
        const cadStats = { ...comps.stats, avgPrice: adjustedAvg }
        console.log(
          `${tag} — USD: $${comps.stats.avgPrice.toFixed(0)}` +
          ` × ${USD_TO_CAD} FX` +
          ` × ${CANADIAN_MARKET_ADJUSTMENT} CA adj` +
          ` = $${adjustedAvg.toFixed(0)} CAD base`,
        )

        // ── Calculator ──────────────────────────────────────────────────────
        const pricing = calculateMarketPrice(
          {
            mileage_km: v.mileage_km ?? 0,
            condition: v.condition ?? 'good',
            carfax_status: v.carfax_status ?? 'Clean',
            known_issues: v.known_issues ?? [],
          },
          cadStats,
        )
        console.log(`${tag} — CAD pricing: base=$${pricing.basePrice}, suggested=$${pricing.suggestedPrice}, compCount=${pricing.compCount}`)

        let status = 'priced_right'
        if (v.listed_price && pricing.suggestedPrice > 0) {
          const pct = (v.listed_price - pricing.suggestedPrice) / pricing.suggestedPrice
          if (pct > PRICED_RIGHT_BAND) status = 'lower'
          else if (pct < -PRICED_RIGHT_BAND) status = 'raise'
        }
        console.log(`${tag} — listed=$${v.listed_price}, status=${status}`)

        // ── DB write ────────────────────────────────────────────────────────
        console.log(`${tag} — writing to DB: market_price=$${pricing.suggestedPrice} status=${status}`)
        const { data: updatedRows, error: updateError } = await supabase
          .from('vehicles')
          .update({
            market_price: pricing.suggestedPrice,
            status,
            price_breakdown: {
              basePrice: pricing.basePrice,
              suggestedPrice: pricing.suggestedPrice,
              compCount: pricing.compCount,
              breakdown: pricing.breakdown,
            },
          })
          .eq('id', v.id)
          .select('id, market_price, status')

        if (updateError) {
          console.log(`${tag} — DB write FAILED: ${updateError.message}`)
        } else if (!updatedRows?.length) {
          console.log(`${tag} — DB write matched 0 rows — RLS blocking or wrong user? (auth uid in JWT may not match user_id)`)
        } else {
          console.log(`${tag} — DB write confirmed: market_price=$${updatedRows[0].market_price} status=${updatedRows[0].status}`)
          updatedCount++
        }

        send({ progress: 1 })
      }

      for (const v of vehicles!) {
        await processVehicle(v)
        await new Promise(r => setTimeout(r, 300))
      }

      console.log(`[refresh-pricing] done — updated ${updatedCount} / ${total}`)
      send({ done: true, updated: updatedCount, total })
      controller.close()
    },
  })

  return new Response(stream, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
