import type { Metadata } from 'next'
import VehicleForm from '@/app/components/VehicleForm'

export const metadata: Metadata = { title: 'Add vehicle · LotPilot' }

export default function AddVehiclePage() {
  return <VehicleForm />
}
