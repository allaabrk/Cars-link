import type { ReactNode } from 'react'
import './globals.css'
export const metadata = { title: 'Garage Link' }
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en" suppressHydrationWarning><body>{children}</body></html>
}
