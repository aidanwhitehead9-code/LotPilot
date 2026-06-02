import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Settings · LotPilot' }

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
