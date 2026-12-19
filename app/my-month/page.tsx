import type { Metadata } from 'next'
import MyMonthClient from './MyMonthClient'

export const metadata: Metadata = { title: 'My month on SocialMate', robots: { index: false } }

export default function MyMonthPage() {
  return <MyMonthClient />
}
