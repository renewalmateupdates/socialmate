'use client'
import { useState, useEffect, useCallback } from 'react'
import { subscribeFailureMessage, testOutcome } from '@/lib/push-messages'

const NETWORK_PROBLEM = 'Could not reach SocialMate. Check your connection and try again.'

// Saves this browser's subscription to the account. Returns what went wrong in words,
// or null when the server has it. Until Dec 2, 2026 the answer was thrown away, so
// Settings read "Active" while the account held no device.
async function saveSubscription(sub: PushSubscription): Promise<string | null> {
  let res: Response
  try {
    res = await fetch('/api/notifications/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subscription: sub.toJSON() }),
    })
  } catch {
    return NETWORK_PROBLEM
  }
  return res.ok ? null : subscribeFailureMessage(res.status)
}

export function usePushNotifications() {
  const [isSupported, setIsSupported] = useState(false)
  const [permission, setPermission] = useState<NotificationPermission>('default')
  const [isSubscribed, setIsSubscribed] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setIsSupported('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)
    if ('Notification' in window) setPermission(Notification.permission)
    checkSubscription()
  }, [])

  const checkSubscription = async () => {
    if (!('serviceWorker' in navigator)) return
    try {
      const reg = await navigator.serviceWorker.getRegistration()
      if (!reg) return
      const sub = await reg.pushManager.getSubscription()
      setIsSubscribed(!!sub)
    } catch {}
  }

  const subscribe = useCallback(async () => {
    if (!isSupported) return false
    setIsLoading(true)
    setError(null)
    try {
      // Ask first, inside the click: Safari and Firefox ignore a permission request that
      // comes after an await, and nothing else needs to happen if the answer is no.
      const perm = await Notification.requestPermission()
      setPermission(perm)
      if (perm === 'default') {
        setError('The question was closed without an answer. Press the button again and choose Allow.')
        return false
      }
      if (perm !== 'granted') return false

      const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
      if (!vapidKey) {
        console.warn('VAPID public key not set')
        setError('Push is not set up on this site yet.')
        return false
      }

      const reg = await navigator.serviceWorker.register('/sw.js')
      await navigator.serviceWorker.ready

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey).buffer as ArrayBuffer,
      })

      const problem = await saveSubscription(sub)
      if (problem) {
        // The browser and the account must agree: a subscription only the browser holds can never get a message.
        await sub.unsubscribe().catch(() => false)
        setError(problem)
        return false
      }

      setIsSubscribed(true)
      return true
    } catch (err) {
      console.error('Push subscription failed:', err)
      setError('This browser could not turn push on. Try again, or use another browser.')
      return false
    } finally {
      setIsLoading(false)
    }
  }, [isSupported])

  const unsubscribe = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const reg = await navigator.serviceWorker.getRegistration()
      const sub = reg ? await reg.pushManager.getSubscription() : null
      if (sub) {
        // Only this browser's row goes: push stays on in the account's other browsers.
        const endpoint = sub.endpoint
        await sub.unsubscribe()
        const res = await fetch('/api/notifications/unsubscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint }),
        }).catch(() => null)
        if (!res?.ok) console.warn('Push is off in this browser, but SocialMate could not remove it from the account yet. It clears itself on the next message.')
      }
      setIsSubscribed(false)
    } catch (err) {
      console.error('Unsubscribe failed:', err)
      setError('This browser could not turn push off. Try again.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  // Sends a test push and says what happened. When the account holds no device although this
  // browser has a subscription (Settings said "Active"), it saves this browser again and asks once more.
  const sendTest = useCallback(async (): Promise<{ ok: boolean; text: string }> => {
    const ask = async () => {
      try {
        const res = await fetch('/api/notifications/test', { method: 'POST' })
        const answer = await res.json().catch(() => ({}))
        return testOutcome({ ...answer, status: res.status })
      } catch {
        return { ok: false, resave: false, text: NETWORK_PROBLEM }
      }
    }

    let outcome = await ask()
    if (outcome.resave) {
      try {
        const reg = await navigator.serviceWorker.getRegistration()
        const sub = reg ? await reg.pushManager.getSubscription() : null
        if (!sub) {
          setIsSubscribed(false)
          return { ok: false, text: 'Push is off in this browser. Turn it on first.' }
        }
        const problem = await saveSubscription(sub)
        if (problem) return { ok: false, text: problem }
      } catch {
        return { ok: false, text: 'This browser could not check its push subscription. Turn push off, then on again.' }
      }
      outcome = await ask()
      if (outcome.resave) return { ok: false, text: 'SocialMate still has no device saved for this account. Turn push off, then on again.' }
    }
    return { ok: outcome.ok, text: outcome.text }
  }, [])

  return { isSupported, permission, isSubscribed, isLoading, error, subscribe, unsubscribe, sendTest }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - base64String.length % 4) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; i++) outputArray[i] = rawData.charCodeAt(i)
  return outputArray
}
