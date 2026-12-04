'use client'

import { useEffect, useState } from 'react'
import { fetchJsonShared } from '@/lib/shared-fetch'

/**
 * Booster posts left on this account, 0 until known. Shares the sidebar's
 * quota request, so asking adds no request of its own (lib/shared-fetch.ts).
 */
export function useXBoosterBalance(): number {
  const [balance, setBalance] = useState(0)
  useEffect(() => {
    fetchJsonShared<{ boosterBalance?: number }>('/api/accounts/twitter/quota', 5 * 60_000)
      .then(d => setBalance(d?.boosterBalance ?? 0))
  }, [])
  return balance
}
