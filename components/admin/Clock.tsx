'use client'
import { useEffect, useState } from 'react'

/** Eastern time, to the second. Its own file, so the shell holds no plain timer. */
export default function Clock() {
  const [now, setNow] = useState<Date | null>(null)
  useEffect(() => {
    setNow(new Date())
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])
  return (
    <span className="cmd-clock">
      {now ? now.toLocaleTimeString('en-US', { timeZone: 'America/New_York', hourCycle: 'h23' }) : '--:--:--'} <i>ET</i>
    </span>
  )
}
