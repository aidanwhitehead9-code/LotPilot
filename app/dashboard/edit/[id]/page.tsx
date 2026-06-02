import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import VehicleForm, { type VehicleInitialData } from '@/app/components/VehicleForm'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Edit vehicle · LotPilot' }

export default async function EditVehiclePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const { data: vehicle } = await supabase
    .from('vehicles')
    .select(
      'year, make, model, trim, vin, listed_price, mileage_km, exterior_color, interior_color, carfax_status, previous_owners, service_records, condition, known_issues, notes, market_price, acquired_at',
    )
    .eq('id', id)
    .single()

  if (!vehicle) notFound()

  return <VehicleForm vehicleId={id} initialData={vehicle as VehicleInitialData} />
}
