'use client'
import { useEffect, useRef, useState, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import Sidebar from '@/components/Sidebar'
import { useWorkspace } from '@/contexts/WorkspaceContext'
import {
  Check, CheckCircle2, Download, Globe, Link2, Lock, Mail, Palette,
  Repeat2, Smartphone, Upload, X as CloseIcon, DollarSign, BarChart3, User,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import PlatformIcon, { hasPlatformIcon } from '@/components/landing/PlatformIcon'
import type { BioLink } from '@/lib/bio-page'
import Toast from '@/components/Toast'
import { uploadMediaFile } from '@/lib/media-upload'
import { track } from '@/lib/analytics'

const NON_PLATFORM_LINK_ICONS: Record<string, LucideIcon> = {
  custom: Link2,
  tip: DollarSign,
  subscribe: Repeat2,
  paywall: Lock,
  email: Mail,
  website: Globe,
}

function LinkGlyph({ id, size = 14, className = '' }: { id?: string; size?: number; className?: string }) {
  if (id && NON_PLATFORM_LINK_ICONS[id]) {
    const Icon = NON_PLATFORM_LINK_ICONS[id]
    return <Icon size={size} className={className} strokeWidth={1.75} />
  }
  if (id && hasPlatformIcon(id)) return <PlatformIcon name={id} size={size} className={className} />
  return <Link2 size={size} className={className} strokeWidth={1.75} />
}

const THEMES = [
  { id: 'white',    label: 'Clean White', bg: 'bg-white',         text: 'text-gray-900',    btn: 'bg-gray-900 text-white'       },
  { id: 'black',    label: 'Midnight',    bg: 'bg-gray-950',      text: 'text-white',       btn: 'bg-white text-gray-900'       },
  { id: 'gray',     label: 'Soft Gray',   bg: 'bg-gray-100',      text: 'text-gray-800',    btn: 'bg-gray-800 text-white'       },
  { id: 'blue',     label: 'Ocean Blue',  bg: 'bg-blue-600',      text: 'text-white',       btn: 'bg-white text-blue-600'       },
  { id: 'purple',   label: 'Deep Purple', bg: 'bg-purple-700',    text: 'text-white',       btn: 'bg-white text-purple-700'     },
  { id: 'green',    label: 'Forest',      bg: 'bg-emerald-700',   text: 'text-white',       btn: 'bg-white text-emerald-700'    },
  { id: 'sunset',   label: 'Sunset',      bg: 'bg-orange-500',    text: 'text-white',       btn: 'bg-white text-orange-500'     },
  { id: 'rose',     label: 'Rose Gold',   bg: 'bg-rose-100',      text: 'text-rose-900',    btn: 'bg-rose-700 text-white'       },
  { id: 'slate',    label: 'Slate',       bg: 'bg-slate-700',     text: 'text-slate-100',   btn: 'bg-slate-100 text-slate-900'  },
  { id: 'amber',    label: 'Amber',       bg: 'bg-amber-400',     text: 'text-amber-950',   btn: 'bg-amber-950 text-amber-100'  },
  { id: 'neon',     label: 'Neon',        bg: 'bg-black',         text: 'text-green-400',   btn: 'bg-green-400 text-black'      },
  { id: 'lavender', label: 'Lavender',    bg: 'bg-violet-100',    text: 'text-violet-900',  btn: 'bg-violet-600 text-white'     },
  { id: 'sand',     label: 'Sand',        bg: 'bg-yellow-50',     text: 'text-yellow-900',  btn: 'bg-yellow-800 text-yellow-50' },
  { id: 'crimson',  label: 'Crimson',     bg: 'bg-red-700',       text: 'text-white',       btn: 'bg-white text-red-700'        },
]

const BTN_STYLES = [
  { id: 'rounded', label: 'Rounded', class: 'rounded-xl'   },
  { id: 'pill',    label: 'Pill',    class: 'rounded-full' },
  { id: 'square',  label: 'Square',  class: 'rounded-none' },
]

const SOCIAL_PLATFORMS = [
  { id: 'instagram', label: 'Instagram',   placeholder: 'https://instagram.com/yourhandle'     },
  { id: 'twitter',   label: 'X / Twitter', placeholder: 'https://x.com/yourhandle'            },
  { id: 'bluesky',   label: 'Bluesky',     placeholder: 'https://bsky.app/profile/yourhandle'  },
  { id: 'mastodon',  label: 'Mastodon',    placeholder: 'https://mastodon.social/@yourhandle'  },
  { id: 'linkedin',  label: 'LinkedIn',    placeholder: 'https://linkedin.com/in/yourname'     },
  { id: 'tiktok',    label: 'TikTok',      placeholder: 'https://tiktok.com/@yourhandle'       },
  { id: 'youtube',   label: 'YouTube',     placeholder: 'https://youtube.com/@yourchannel'     },
  { id: 'discord',   label: 'Discord',     placeholder: 'https://discord.gg/yourserver'        },
  { id: 'telegram',  label: 'Telegram',    placeholder: 'https://t.me/yourhandle'              },
  { id: 'pinterest', label: 'Pinterest',   placeholder: 'https://pinterest.com/yourhandle'     },
]

const LINK_TYPES = [
  { id: 'custom',    label: 'Custom Link' },
  { id: 'tip',       label: 'Tip Jar' },
  { id: 'subscribe', label: 'Fan Subscribe' },
  { id: 'paywall',   label: 'Paywalled Post' },
  { id: 'youtube',   label: 'YouTube' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'twitter',   label: 'X / Twitter' },
  { id: 'bluesky',   label: 'Bluesky' },
  { id: 'mastodon',  label: 'Mastodon' },
  { id: 'discord',   label: 'Discord' },
  { id: 'telegram',  label: 'Telegram' },
  { id: 'tiktok',    label: 'TikTok' },
  { id: 'linkedin',  label: 'LinkedIn' },
  { id: 'email',     label: 'Email' },
  { id: 'website',   label: 'Website' },
]

const PUBLIC_BASE = 'socialmate.studio/l'
const CUSTOM_DOMAIN_REFERRAL_THRESHOLD = 3

// A profile picture is shown at 80 px, so a phone photo is cut to a 512 px square before it is stored.
async function squarePicture(file: File): Promise<File> {
  const image = await createImageBitmap(file)
  const side = Math.min(image.width, image.height), size = Math.min(512, side)
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size })
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, size, size)
  ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size)
  const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, 'image/jpeg', 0.88))
  if (!blob) throw new Error('could not draw the picture')
  return new File([blob], 'picture.jpg', { type: 'image/jpeg' })
}

const emptyLink = (): BioLink => ({ id: crypto.randomUUID(), title: '', url: '', active: true, type: 'custom' })

export default function LinkInBio() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  // The address the saved page answers on. Empty until the first save, and what every copy, view and QR button uses.
  const [savedSlug, setSavedSlug] = useState('')
  const [showPreview, setShowPreview] = useState(false)

  const [name, setName] = useState('')
  const [bio, setBio] = useState('')
  const [slug, setSlug] = useState('')
  const [slugAvailable, setSlugAvailable] = useState<boolean | null>(null)
  const [checkingSlug, setCheckingSlug] = useState(false)
  const [avatarUrl, setAvatarUrl] = useState('')
  const [uploadingPicture, setUploadingPicture] = useState(false)
  const [theme, setTheme] = useState('white')
  const [btnStyle, setBtnStyle] = useState('rounded')
  const [links, setLinks] = useState<BioLink[]>(() => [emptyLink()])
  const [socials, setSocials] = useState<Record<string, string>>({})
  const [activeTab, setActiveTab] = useState<'links' | 'design' | 'socials' | 'domain' | 'analytics'>('links')
  const [analyticsData, setAnalyticsData] = useState<{ total_clicks: number; by_link: Record<string, number>; by_source?: Array<{ source: string; clicks: number }> } | null>(null)
  const [analyticsLoading, setAnalyticsLoading] = useState(false)
  const [showQr, setShowQr] = useState(false)
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)
  const [copied, setCopied] = useState(false)
  const [justSaved, setJustSaved] = useState(false)
  const [creatorHandle, setCreatorHandle] = useState<string | null>(null)
  const [paywalledPosts, setPaywalledPosts] = useState<{ id: string; title: string }[]>([])

  const [customDomainUnlocked, setCustomDomainUnlocked] = useState(false)
  const [customDomain, setCustomDomain] = useState('')
  const [savedDomain, setSavedDomain] = useState('')
  const [savingDomain, setSavingDomain] = useState(false)
  const [payingReferrals, setPayingReferrals] = useState(0)

  const router = useRouter()
  const { plan } = useWorkspace()
  const canUseCustomDomain = plan === 'pro' || plan === 'agency' || customDomainUnlocked

  const loadAnalytics = useCallback(async () => {
    setAnalyticsLoading(true)
    try {
      const res = await fetch('/api/bio/analytics')
      if (res.ok) {
        const d = await res.json()
        setAnalyticsData(d)
      }
    } finally {
      setAnalyticsLoading(false)
    }
  }, [])

  // One timer: a second message used to be cleared by the first one's.
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const showToast = (message: string, type: 'success' | 'error') => {
    clearTimeout(toastTimer.current)
    setToast({ message, type })
    toastTimer.current = setTimeout(() => setToast(null), type === 'error' ? 6000 : 3000)
  }

  const uploadPicture = async (file: File | undefined) => {
    if (!file) return
    setUploadingPicture(true)
    const small = await squarePicture(file).catch(() => null)
    const result = small ? await uploadMediaFile(small) : { ok: false as const, error: 'That file isn’t a picture this browser can open. Try a JPG or PNG.' }
    setUploadingPicture(false)
    if (!result.ok) { showToast(result.error, 'error'); return }
    setAvatarUrl(result.url)
    showToast('Picture added. Press Save Page to put it on your page.', 'success')
  }

  useEffect(() => {
    const load = async () => {
      const { data: { user: authUser } } = await supabase.auth.getUser()
      if (!authUser) { router.push('/login'); return }

      const res = await fetch('/api/bio/page').catch(() => null)
      const { page: bioData, error: loadError } = await res?.json().catch(() => null) ?? { page: null, error: 'Could not load your page. Refresh to try again.' }
      if (loadError) showToast(loadError, 'error')

      if (bioData) {
        showSaved(bioData)
        setCustomDomain(bioData.custom_domain || '')
        setSavedDomain(bioData.custom_domain || '')
      } else {
        const defaultSlug = authUser.email?.split('@')[0]?.toLowerCase().replace(/[^a-z0-9]/g, '') || ''
        setSlug(defaultSlug)
      }

      const { data: settings } = await supabase
        .from('user_settings').select('custom_domain_unlocked').eq('user_id', authUser.id).single()
      if (settings) setCustomDomainUnlocked(settings.custom_domain_unlocked || false)

      // Fetch creator handle for tip/subscribe/paywall quick-add
      try {
        const { data: ws } = await supabase
          .from('workspaces').select('id').eq('owner_id', authUser.id).eq('is_personal', true).single()
        if (ws) {
          const cmRes = await fetch(`/api/monetize/settings?workspace_id=${ws.id}`)
          if (cmRes.ok) {
            const cmData = await cmRes.json()
            const handle = cmData?.settings?.page_handle
            if (handle) {
              setCreatorHandle(handle)
              // Also fetch paywalled posts for quick-add
              const postsRes = await fetch(`/api/monetize/paywalled-posts?workspace_id=${ws.id}`)
              if (postsRes.ok) {
                const postsData = await postsRes.json()
                if (Array.isArray(postsData.posts)) {
                  setPaywalledPosts(postsData.posts.map((p: any) => ({ id: p.id, title: p.title })))
                }
              }
            }
          }
        }
      } catch { /* non-fatal */ }

      const { data: referrals } = await supabase
        .from('referral_conversions').select('status').eq('affiliate_user_id', authUser.id)
      if (referrals) {
        setPayingReferrals(referrals.filter(r => r.status === 'eligible' || r.status === 'paid').length)
      }

      setLoading(false)
    }
    load()
  }, [router])

  // The form, set from what the server holds: cleaned addresses, and the link ids clicks are counted by.
  function showSaved(page: { display_name?: string; bio?: string; slug?: string; avatar_url?: string; theme?: string; btn_style?: string; links?: BioLink[]; socials?: Record<string, string> }) {
    setSavedSlug(page.slug || '')
    setName(page.display_name || '')
    setBio(page.bio || '')
    setSlug(page.slug || '')
    setAvatarUrl(page.avatar_url || '')
    setTheme(page.theme || 'white')
    setBtnStyle(page.btn_style || 'rounded')
    setLinks(page.links?.length ? page.links : [emptyLink()])
    setSocials(page.socials || {})
  }

  const checkSlug = async (val: string) => {
    if (val.length < 2) { setSlugAvailable(null); return }
    setCheckingSlug(true)
    const res = await fetch(`/api/bio/page?slug=${encodeURIComponent(val)}`).catch(() => null)
    const answer = res?.ok ? await res.json().catch(() => null) : null
    setSlugAvailable(answer ? Boolean(answer.available) : null)
    setCheckingSlug(false)
  }

  const addLink    = () => setLinks(prev => [...prev, emptyLink()])
  const removeLink = (id: string) => setLinks(prev => prev.filter(l => l.id !== id))
  const updateLink = (id: string, field: keyof BioLink, value: any) =>
    setLinks(prev => prev.map(l => l.id === id ? { ...l, [field]: value } : l))
  const moveLink   = (id: string, direction: 'up' | 'down') => {
    const idx = links.findIndex(l => l.id === id)
    if (direction === 'up' && idx === 0) return
    if (direction === 'down' && idx === links.length - 1) return
    const newLinks = Array.from(links)
    const swap = direction === 'up' ? idx - 1 : idx + 1
    ;[newLinks[idx], newLinks[swap]] = [newLinks[swap], newLinks[idx]]
    setLinks(newLinks)
  }

  const handleSave = async () => {
    setSaving(true)
    const res = await fetch('/api/bio/page', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, bio, slug, avatar_url: avatarUrl, theme, btn_style: btnStyle, links, socials }),
    }).catch(() => null)
    const answer = await res?.json().catch(() => null)
    setSaving(false)
    if (!res?.ok || !answer?.page) {
      if (res?.status === 409) setSlugAvailable(false)
      showToast(answer?.error || 'Could not save your page. Check your connection and try again.', 'error')
      return
    }
    showSaved(answer.page)
    setSlugAvailable(null)
    setJustSaved(true)
    showToast('Saved. Your page is live.', 'success')
  }

  const handleSaveDomain = async () => {
    setSavingDomain(true)
    const res = await fetch('/api/bio/domain', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ domain: customDomain }),
    }).catch(() => null)
    const answer = await res?.json().catch(() => null)
    setSavingDomain(false)
    if (!res?.ok) { showToast(answer?.error || 'Could not save your domain. Check your connection and try again.', 'error'); return }
    setCustomDomain(answer.domain || '')
    setSavedDomain(answer.domain || '')
    showToast(answer.domain ? 'Request sent. We’ll email you the next step.' : 'Domain removed.', 'success')
  }

  // Always our own address: a custom domain only works once it is switched on.
  const pageUrl = `https://${PUBLIC_BASE}/${savedSlug}`

  const writePost = () => {
    track('bio_post_started')
    router.push(`/compose?content=${encodeURIComponent(`All my links are in one place now:\n${pageUrl}`)}`)
  }

  const copyLink = () => {
    navigator.clipboard.writeText(pageUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const currentTheme    = THEMES.find(t => t.id === theme) || THEMES[0]
  const currentBtnStyle = BTN_STYLES.find(b => b.id === btnStyle) || BTN_STYLES[0]
  const activeLinks     = links.filter(l => l.title.trim() && l.url.trim() && l.active)

  // Called as a function, not mounted as {renderPreviewPanel()}: a component defined inside
  // another is a new type every render, so React would rebuild the preview each time.
  const renderPreviewPanel = () => (
    <div className="space-y-4">
      <div className="bg-surface border border-theme rounded-2xl p-4">
        <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-3">Live Preview</p>

        {/* Phone mockup */}
        <div className="flex justify-center">
          <div className="relative w-[210px]">
            {/* Phone shell — sharp multi-layer shadow */}
            <div className="relative bg-gradient-to-b from-gray-800 to-gray-900 rounded-[2.8rem] p-[3px] shadow-[0_0_0_1px_rgba(255,255,255,0.06),0_2px_0_0_rgba(255,255,255,0.04)_inset,0_25px_70px_-8px_rgba(0,0,0,0.65),0_8px_24px_-4px_rgba(0,0,0,0.4)]">
              {/* Inner bezel */}
              <div className="bg-black rounded-[2.6rem] overflow-hidden ring-1 ring-white/5">
                {/* Dynamic Island / notch bar */}
                <div className="flex justify-center items-center pt-2.5 pb-1.5 bg-black">
                  <div className="w-20 h-5 bg-black rounded-full border border-gray-800/80 flex items-center justify-center gap-1.5 shadow-inner">
                    <div className="w-1.5 h-1.5 rounded-full bg-gray-700/80" />
                    <div className="w-2.5 h-2.5 rounded-full bg-gray-700/60" />
                  </div>
                </div>
                {/* Screen content */}
                <div className={`${currentTheme.bg} min-h-[380px] overflow-y-auto`}
                  style={{ scrollbarWidth: 'none' }}>
                  <div className="flex flex-col items-center px-4 pt-6 pb-8">
                    {/* Avatar */}
                    <div className="w-16 h-16 rounded-full bg-gray-200 flex items-center justify-center text-2xl mb-3 overflow-hidden border-2 border-white/20 flex-shrink-0 shadow-[0_4px_12px_rgba(0,0,0,0.25)]">
                      {avatarUrl
                        ? <img src={avatarUrl} alt={name} className="w-full h-full object-cover"
                            onError={e => { (e.target as HTMLImageElement).style.display = 'none' }} />
                        : <span>{name?.[0]?.toUpperCase() || <User size={20} strokeWidth={1.75} />}</span>
                      }
                    </div>
                    <h2 className={`text-[12px] font-extrabold text-center mb-1 leading-tight ${currentTheme.text}`}>
                      {name || 'Your Name'}
                    </h2>
                    {bio && (
                      <p className={`text-[9.5px] text-center mb-3 leading-relaxed opacity-70 max-w-[148px] ${currentTheme.text}`}>
                        {bio}
                      </p>
                    )}
                    {/* Social icons */}
                    {Object.entries(socials).filter(([, v]) => v).length > 0 && (
                      <div className="flex items-center gap-2 mb-3.5 flex-wrap justify-center">
                        {SOCIAL_PLATFORMS.filter(p => socials[p.id]).map(p => (
                          <span key={p.id} className="leading-none"><LinkGlyph id={p.id} size={14} /></span>
                        ))}
                      </div>
                    )}
                    {/* Links */}
                    <div className="w-full space-y-2">
                      {activeLinks.length === 0 ? (
                        <div className={`text-[9px] text-center opacity-40 py-4 ${currentTheme.text}`}>
                          Add links to see them here
                        </div>
                      ) : (
                        activeLinks.map(link => (
                          <div key={link.id}
                            className={`w-full py-2.5 px-3 text-[10px] font-bold text-center flex items-center justify-center gap-1.5 shadow-sm ${currentTheme.btn} ${currentBtnStyle.class}`}>
                            <span className="leading-none"><LinkGlyph id={link.type} size={11} /></span>
                            <span>{link.title}</span>
                          </div>
                        ))
                      )}
                    </div>
                    {plan === 'free' && (
                      <p className={`text-[8px] mt-5 opacity-25 ${currentTheme.text}`}>Made with SocialMate</p>
                    )}
                  </div>
                </div>
                {/* Bottom home bar */}
                <div className="flex justify-center py-2.5 bg-black">
                  <div className="w-24 h-1 bg-gray-600 rounded-full" />
                </div>
              </div>
            </div>
            {/* Side buttons — left */}
            <div className="absolute -left-[3px] top-[4.5rem] w-[3px] h-5 bg-gray-700 rounded-l-full" />
            <div className="absolute -left-[3px] top-[6rem] w-[3px] h-9 bg-gray-700 rounded-l-full" />
            <div className="absolute -left-[3px] top-[9.5rem] w-[3px] h-9 bg-gray-700 rounded-l-full" />
            {/* Power button — right */}
            <div className="absolute -right-[3px] top-[5.5rem] w-[3px] h-14 bg-gray-700 rounded-r-full" />
          </div>
        </div>
      </div>

      {/* Copy link block */}
      {savedSlug && (
        <div className="bg-black rounded-2xl p-4">
          <p className="text-xs font-bold text-gray-400 mb-1">Your page is live at</p>
          <a href={pageUrl} target="_blank" rel="noopener noreferrer" className="block text-[11px] text-white font-mono mb-3 break-all opacity-70 hover:opacity-100 underline underline-offset-2">
            {PUBLIC_BASE}/{savedSlug}
          </a>
          <button onClick={copyLink}
            className={`w-full py-2.5 text-xs font-bold rounded-xl transition-all ${
              copied ? 'bg-green-400 text-black' : 'bg-white text-black hover:opacity-80'
            }`}>
            {copied ? '✓ Copied!' : <><Link2 size={13} strokeWidth={2} className="inline align-text-bottom mr-1.5" />Copy My Link</>}
          </button>
        </div>
      )}
    </div>
  )

  if (loading) {
    return (
      <div className="min-h-dvh bg-theme flex">
        <Sidebar />
        <div className="md:ml-56 flex-1 min-w-0 flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-black dark:border-amber-500" />
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-theme flex">
      <Sidebar />
      <div className="md:ml-56 flex-1 min-w-0 p-4 md:p-8">
        <div className="max-w-5xl mx-auto">

          {/* HEADER */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">Link in Bio</h1>
              <p className="text-sm text-gray-400 dark:text-gray-500 mt-0.5">One page with all your links, free, for the link in your profile.</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {savedSlug && (
                <a href={pageUrl} target="_blank" rel="noopener noreferrer"
                  className="text-xs font-bold px-4 py-2.5 rounded-xl transition-all bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 hover:border-gray-400 dark:hover:border-gray-400 shadow-sm">
                  View Page
                </a>
              )}
              {savedSlug && (
                <button onClick={copyLink}
                  className={`text-xs font-bold px-4 py-2.5 rounded-xl transition-all flex items-center gap-1.5 ${
                    copied
                      ? 'bg-green-500 text-white shadow-sm'
                      : 'bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 hover:border-gray-400 dark:hover:border-gray-400 shadow-sm'
                  }`}>
                  {copied ? '✓ Copied!' : <><Link2 size={13} strokeWidth={2} className="inline align-text-bottom mr-1.5" />Copy Bio Link</>}
                </button>
              )}
              <button
                onClick={() => setShowPreview(p => !p)}
                className="lg:hidden text-xs font-bold px-3 py-2 border border-gray-200 dark:border-gray-600 rounded-xl hover:border-gray-400 transition-all">
                {showPreview ? 'Hide Preview' : 'Preview'}
              </button>
              <button onClick={handleSave} disabled={saving}
                className="bg-black text-white text-xs font-bold px-5 py-2.5 rounded-xl hover:opacity-80 transition-all disabled:opacity-40">
                {saving ? 'Saving...' : 'Save Page'}
              </button>
            </div>
          </div>

          {/* MOBILE PREVIEW */}
          {showPreview && (
            <div className="lg:hidden mb-6">
              {renderPreviewPanel()}
            </div>
          )}

          {/* A page nobody is told about gets no visits, so the next step is right here. */}
          {justSaved && savedSlug && (
            <div className="mb-6 rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 p-4">
              <p className="text-sm font-bold text-amber-800 dark:text-amber-300">Your page is live. Now tell people.</p>
              <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">Put the link in your profile, then post it once so your followers see it.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={writePost}
                  className="min-h-[44px] rounded-xl bg-amber-500 px-4 text-xs font-bold text-black transition-colors hover:bg-amber-400">Write the post</button>
                <button type="button" onClick={copyLink}
                  className="min-h-[44px] rounded-xl border border-amber-300 dark:border-amber-700 px-4 text-xs font-bold text-amber-800 dark:text-amber-300">{copied ? 'Copied' : 'Copy the link'}</button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">

              {/* PROFILE */}
              <div className="bg-surface border border-theme rounded-2xl p-5 space-y-4">
                <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide">Profile</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-gray-500 dark:text-gray-400 block mb-1.5">
                      Display Name <span className="text-red-400">*</span>
                    </label>
                    <input type="text" value={name} onChange={e => setName(e.target.value)}
                      placeholder="Your name or brand"
                      className="w-full px-3 py-2.5 text-sm border border-gray-200 dark:border-gray-600 rounded-xl focus:outline-none focus:border-gray-400 dark:bg-gray-900 dark:text-gray-100" />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-500 dark:text-gray-400 block mb-1.5">
                      Page URL <span className="text-red-400">*</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-gray-400 dark:text-gray-500 font-semibold">/l/</span>
                      <input type="text" value={slug}
                        onChange={e => { const val = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''); setSlug(val); setSlugAvailable(null) }}
                        onBlur={() => checkSlug(slug)}
                        placeholder="yourname"
                        className={`w-full pl-8 pr-8 py-2.5 text-sm border rounded-xl focus:outline-none transition-all dark:bg-gray-900 dark:text-gray-100 ${
                          slugAvailable === false ? 'border-red-300' : slugAvailable === true ? 'border-green-300' : 'border-gray-200 dark:border-gray-600 focus:border-gray-400'
                        }`} />
                      {checkingSlug && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400 dark:text-gray-500">...</span>}
                      {slugAvailable === true  && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-green-500"><Check size={13} strokeWidth={2.5} /></span>}
                      {slugAvailable === false && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-red-500"><CloseIcon size={13} strokeWidth={2.5} /></span>}
                    </div>
                  </div>
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-500 dark:text-gray-400 block mb-1.5">Bio</label>
                  <textarea value={bio} onChange={e => setBio(e.target.value.slice(0, 150))}
                    placeholder="A short description of you or your brand..."
                    rows={2} maxLength={150}
                    className="w-full px-3 py-2.5 text-sm border border-gray-200 dark:border-gray-600 rounded-xl focus:outline-none focus:border-gray-400 resize-none dark:bg-gray-900 dark:text-gray-100" />
                  <p className={`text-xs mt-1 ${bio.length >= 140 ? 'text-orange-500 font-semibold' : 'text-gray-400 dark:text-gray-500'}`}>
                    {bio.length}/150
                  </p>
                </div>
                <div>
                  <label htmlFor="bio-picture" className="text-xs font-bold text-gray-500 dark:text-gray-400 block mb-1.5">
                    Picture <span className="text-gray-400 dark:text-gray-500 font-normal">(upload one, or paste an image link)</span>
                  </label>
                  <div className="flex gap-2">
                    <label className={`min-h-[44px] flex-shrink-0 inline-flex items-center gap-1.5 px-4 text-xs font-bold border border-gray-200 dark:border-gray-600 rounded-xl transition-all focus-within:ring-2 focus-within:ring-black dark:focus-within:ring-white ${uploadingPicture ? 'opacity-50' : 'cursor-pointer hover:border-gray-400'}`}>
                      <Upload size={13} strokeWidth={2} />{uploadingPicture ? 'Uploading...' : 'Upload'}
                      <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" disabled={uploadingPicture}
                        onChange={e => { uploadPicture(e.target.files?.[0]); e.target.value = '' }} />
                    </label>
                    <input id="bio-picture" type="url" value={avatarUrl} onChange={e => setAvatarUrl(e.target.value)}
                      placeholder="https://example.com/photo.jpg"
                      className="flex-1 min-w-0 px-3 py-2.5 text-sm border border-gray-200 dark:border-gray-600 rounded-xl focus:outline-none focus:border-gray-400 dark:bg-gray-900 dark:text-gray-100" />
                  </div>
                </div>
              </div>

              {/* TABS */}
              <div className="flex items-center gap-1 bg-surface border border-theme rounded-2xl p-1 overflow-x-auto">
                {[
                  { id: 'links',     label: 'Links',     Icon: Link2 },
                  { id: 'socials',   label: 'Socials',   Icon: Smartphone },
                  { id: 'design',    label: 'Design',    Icon: Palette },
                  { id: 'domain',    label: 'Domain',    Icon: canUseCustomDomain ? Globe : Lock },
                  { id: 'analytics', label: 'Analytics', Icon: BarChart3 },
                ].map(tab => (
                  <button key={tab.id} onClick={() => {
                    setActiveTab(tab.id as any)
                    if (tab.id === 'analytics') loadAnalytics()
                  }}
                    className={`flex-1 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap inline-flex items-center justify-center gap-1.5 ${
                      activeTab === tab.id ? 'bg-black text-white' : 'text-gray-500 dark:text-gray-400 hover:text-black dark:hover:text-white'
                    }`}>
                    <tab.Icon size={13} strokeWidth={2} /> {tab.label}
                  </button>
                ))}
              </div>

              {/* LINKS TAB */}
              {activeTab === 'links' && (
                <div className="bg-surface border border-theme rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide">Links</p>
                    <p className="text-xs text-gray-400 dark:text-gray-500">{activeLinks.length} active</p>
                  </div>
                  {links.length === 0 && (
                    <div className="py-8 text-center">
                      <p className="text-sm font-bold text-gray-400 dark:text-gray-500 mb-1">No links yet</p>
                      <p className="text-xs text-gray-400 dark:text-gray-500">Add links to your bio page below.</p>
                    </div>
                  )}
                  {links.map((link, i) => (
                    <div key={link.id}
                      className={`border rounded-2xl p-3 transition-all ${
                        link.active
                          ? 'border-gray-200 dark:border-gray-700'
                          : 'border-gray-100 dark:border-gray-800 opacity-50'
                      }`}>
                      {/* Top controls row */}
                      <div className="flex items-center gap-2 mb-2">
                        <div className="flex items-center gap-0.5">
                          <button onClick={() => moveLink(link.id, 'up')} disabled={i === 0}
                            className="w-5 h-5 flex items-center justify-center text-gray-300 dark:text-gray-600 hover:text-gray-600 dark:hover:text-gray-400 disabled:opacity-0 transition-all rounded">
                            ↑
                          </button>
                          <button onClick={() => moveLink(link.id, 'down')} disabled={i === links.length - 1}
                            className="w-5 h-5 flex items-center justify-center text-gray-300 dark:text-gray-600 hover:text-gray-600 dark:hover:text-gray-400 disabled:opacity-0 transition-all rounded">
                            ↓
                          </button>
                        </div>
                        {/* Type selector */}
                        <select
                          value={link.type || 'custom'}
                          onChange={e => updateLink(link.id, 'type', e.target.value)}
                          className="text-xs border border-gray-200 dark:border-gray-600 rounded-lg px-1.5 py-1 focus:outline-none bg-white dark:bg-gray-800 dark:text-gray-200 flex-shrink-0">
                          {LINK_TYPES.map(lt => (
                            <option key={lt.id} value={lt.id}>{lt.label}</option>
                          ))}
                        </select>
                        <span className="text-xs text-gray-300 dark:text-gray-600 font-bold flex-1 text-right">#{i + 1}</span>
                        {/* Active toggle */}
                        <button onClick={() => updateLink(link.id, 'active', !link.active)}
                          title={link.active ? 'Active — click to hide' : 'Hidden — click to show'}
                          className={`w-8 h-4 rounded-full transition-all relative flex-shrink-0 ${link.active ? 'bg-black' : 'bg-gray-200 dark:bg-gray-700'}`}>
                          <div className={`w-3 h-3 bg-white rounded-full absolute top-0.5 transition-all ${link.active ? 'left-4' : 'left-0.5'}`} />
                        </button>
                        <button onClick={() => removeLink(link.id)}
                          className="text-xs text-gray-300 dark:text-gray-600 hover:text-red-400 transition-all ml-0.5 w-5 h-5 flex items-center justify-center">
                          <CloseIcon size={12} strokeWidth={2} />
                        </button>
                      </div>
                      {/* Inputs row */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={link.title}
                          onChange={e => updateLink(link.id, 'title', e.target.value)}
                          placeholder="Button label"
                          className="px-3 py-2 text-xs border border-gray-200 dark:border-gray-600 rounded-xl focus:outline-none focus:border-gray-400 dark:bg-gray-800 dark:text-gray-100" />
                        <input
                          type="url"
                          value={link.url}
                          onChange={e => updateLink(link.id, 'url', e.target.value)}
                          placeholder="https://..."
                          className="px-3 py-2 text-xs border border-gray-200 dark:border-gray-600 rounded-xl focus:outline-none focus:border-gray-400 dark:bg-gray-800 dark:text-gray-100" />
                      </div>
                    </div>
                  ))}
                  <button onClick={addLink}
                    className="w-full py-2.5 border-2 border-dashed border-gray-200 dark:border-gray-600 rounded-2xl text-xs font-bold text-gray-400 dark:text-gray-500 hover:border-gray-400 hover:text-black dark:hover:text-white transition-all">
                    + Add Link
                  </button>

                  {/* Monetize quick-add */}
                  <div className="pt-1">
                    <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-2 inline-flex items-center gap-1.5"><DollarSign size={12} strokeWidth={2} /> Monetize</p>
                    {creatorHandle ? (
                      <div className="space-y-2">
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            onClick={() => setLinks(prev => [...prev, { id: crypto.randomUUID(), title: 'Send a Tip 💸', url: `https://socialmate.studio/creator/${creatorHandle}`, active: true, type: 'tip' }])}
                            className="py-2 border-2 border-dashed border-amber-300 dark:border-amber-700 rounded-xl text-xs font-bold text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/20 transition-all"
                          >
                            + Tip Jar
                          </button>
                          <button
                            onClick={() => setLinks(prev => [...prev, { id: crypto.randomUUID(), title: 'Become a Fan 🔁', url: `https://socialmate.studio/creator/${creatorHandle}`, active: true, type: 'subscribe' }])}
                            className="py-2 border-2 border-dashed border-emerald-300 dark:border-emerald-700 rounded-xl text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-all"
                          >
                            + Fan Subscribe
                          </button>
                        </div>
                        {/* Paywalled posts quick-add */}
                        {paywalledPosts.length > 0 && (
                          <div>
                            <p className="text-[10px] font-semibold text-gray-400 dark:text-gray-500 mb-1.5 inline-flex items-center gap-1"><Lock size={10} strokeWidth={2} /> Exclusive Posts</p>
                            <div className="space-y-1.5">
                              {paywalledPosts.map(post => (
                                <button
                                  key={post.id}
                                  onClick={() => setLinks(prev => [...prev, {
                                    id: crypto.randomUUID(),
                                    title: `🔒 ${post.title}`,
                                    url: `https://socialmate.studio/creator/${creatorHandle}#post-${post.id}`,
                                    active: true,
                                    type: 'paywall',
                                  }])}
                                  className="w-full py-2 px-3 border-2 border-dashed border-purple-300 dark:border-purple-700 rounded-xl text-xs font-bold text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-900/20 transition-all text-left truncate"
                                >
                                  + {post.title}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                        {paywalledPosts.length === 0 && (
                          <a
                            href="/monetize/hub"
                            className="block w-full py-2 border-2 border-dashed border-purple-200 dark:border-purple-800 rounded-xl text-xs text-purple-400 dark:text-purple-500 text-center hover:border-purple-400 hover:text-purple-600 transition-all"
                          >
<Lock size={11} strokeWidth={2} className="inline align-text-bottom mr-1" />Add exclusive posts in Creator Hub →
                          </a>
                        )}
                      </div>
                    ) : (
                      <a
                        href="/monetize/hub"
                        className="block w-full py-2 border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-400 dark:text-gray-500 text-center hover:border-amber-400 hover:text-amber-500 transition-all"
                      >
                        Set up Creator Hub to add tip + subscribe buttons →
                      </a>
                    )}
                  </div>
                </div>
              )}

              {/* SOCIALS TAB */}
              {activeTab === 'socials' && (
                <div className="bg-surface border border-theme rounded-2xl p-5 space-y-3">
                  <div className="mb-1">
                    <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide">Social Profiles</p>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">These appear as icons above your links.</p>
                  </div>
                  {SOCIAL_PLATFORMS.map((p) => (
                    <div key={p.id} className="flex items-center gap-3">
                      <span className="w-7 flex-shrink-0 flex items-center justify-center leading-none"><LinkGlyph id={p.id} size={20} /></span>
                      <div className="flex-1 min-w-0">
                        <label className="text-[10px] font-bold text-gray-400 dark:text-gray-500 block mb-0.5">{p.label}</label>
                        <input
                          type="url"
                          value={socials[p.id] || ''}
                          onChange={e => setSocials(prev => ({ ...prev, [p.id]: e.target.value }))}
                          placeholder={p.placeholder}
                          className="w-full px-3 py-2 text-xs border border-gray-200 dark:border-gray-600 rounded-xl focus:outline-none focus:border-gray-400 dark:bg-gray-800 dark:text-gray-100" />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* DESIGN TAB */}
              {activeTab === 'design' && (
                <div className="bg-surface border border-theme rounded-2xl p-5 space-y-5">
                  <div>
                    <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-3">Theme</p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {THEMES.map(t => (
                        <button key={t.id} onClick={() => setTheme(t.id)}
                          className={`flex items-center gap-2 p-3 rounded-xl border-2 transition-all ${theme === t.id ? 'border-black dark:border-white' : 'border-gray-100 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-500'}`}>
                          <div className={`w-5 h-5 rounded-lg ${t.bg} border border-gray-200 dark:border-gray-600 flex-shrink-0`} />
                          <span className="text-xs font-semibold truncate">{t.label}</span>
                          {theme === t.id && <Check size={14} strokeWidth={2.5} className="ml-auto flex-shrink-0" />}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-3">Button Style</p>
                    <div className="flex gap-2 md:gap-3">
                      {BTN_STYLES.map(b => (
                        <button key={b.id} onClick={() => setBtnStyle(b.id)}
                          className={`flex-1 py-2.5 text-xs font-bold border-2 transition-all ${b.class} ${
                            btnStyle === b.id ? 'border-black bg-black text-white' : 'border-gray-200 dark:border-gray-600 hover:border-gray-400'
                          }`}>
                          {b.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className={`rounded-2xl p-4 ${plan === 'free' ? 'bg-gray-50 dark:bg-gray-800 border border-theme' : 'bg-surface border border-theme-md'}`}>
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold">Remove "Made with SocialMate" branding</p>
                        <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
                          {plan === 'free' ? 'Available on Pro and Agency plans' : 'Your bio page shows no SocialMate branding'}
                        </p>
                      </div>
                      {plan === 'free' ? (
                        <span className="text-xs font-bold bg-gray-200 dark:bg-gray-700 text-gray-500 dark:text-gray-400 px-2.5 py-1 rounded-full flex-shrink-0">Pro</span>
                      ) : (
                        <div className="w-10 h-5 rounded-full bg-black relative flex-shrink-0">
                          <div className="w-3.5 h-3.5 bg-white rounded-full absolute top-0.5 right-0.5" />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* ANALYTICS TAB */}
              {activeTab === 'analytics' && (
                <div className="space-y-4">
                  {/* QR Code section */}
                  <div className="bg-surface border border-theme rounded-2xl p-5">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide">QR Code</p>
                        <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">Share your QR code anywhere to grow your audience</p>
                      </div>
                      {savedSlug && (
                        <button
                          onClick={() => setShowQr(p => !p)}
                          className="text-xs font-bold px-4 py-2 bg-black text-white rounded-xl hover:opacity-80 transition-all">
                          {showQr ? 'Hide QR' : 'Show QR'}
                        </button>
                      )}
                    </div>
                    {!savedSlug && (
                      <p className="text-xs text-gray-400 dark:text-gray-500">Save your bio page first to generate a QR code.</p>
                    )}
                    {savedSlug && showQr && (
                      <div className="flex flex-col items-center gap-4 pt-2">
                        <div className="bg-white p-3 rounded-2xl shadow-sm border border-gray-100">
                          <img
                            src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(pageUrl)}`}
                            alt="QR code for your bio page"
                            width={200}
                            height={200}
                            className="block"
                          />
                        </div>
                        <div className="text-center space-y-1">
                          <p className="text-xs font-mono text-gray-500 dark:text-gray-400">{PUBLIC_BASE}/{savedSlug}</p>
                          <a
                            href={`https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(pageUrl)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-block text-xs font-bold px-4 py-2 border border-gray-200 dark:border-gray-600 rounded-xl hover:border-gray-400 transition-all">
<Download size={13} strokeWidth={2} className="inline align-text-bottom mr-1.5" />Download QR Code
                          </a>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Click Analytics */}
                  <div className="bg-surface border border-theme rounded-2xl p-5">
                    <div className="flex items-center justify-between mb-4">
                      <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide">Click Analytics</p>
                      <button
                        onClick={loadAnalytics}
                        disabled={analyticsLoading}
                        className="text-xs font-bold px-3 py-1.5 border border-gray-200 dark:border-gray-600 rounded-xl hover:border-gray-400 transition-all disabled:opacity-40">
                        {analyticsLoading ? 'Loading...' : '↻ Refresh'}
                      </button>
                    </div>

                    {analyticsLoading && !analyticsData && (
                      <div className="flex justify-center py-8">
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-gray-400" />
                      </div>
                    )}

                    {!analyticsLoading && !analyticsData && (
                      <p className="text-xs text-gray-400 dark:text-gray-500 text-center py-6">
                        No analytics yet. Click "Refresh" to load your stats.
                      </p>
                    )}

                    {analyticsData && (
                      <div className="space-y-4">
                        {/* Total */}
                        <div className="bg-black rounded-xl p-4 text-center">
                          <p className="text-3xl font-extrabold text-white">{analyticsData.total_clicks.toLocaleString()}</p>
                          <p className="text-xs text-gray-400 mt-1">Total clicks (all time)</p>
                        </div>

                        {/* Per link bars (last 30 days) */}
                        {links.filter(l => l.title.trim() && l.url.trim()).length > 0 && (
                          <div>
                            <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-3">Clicks per link (last 30 days)</p>
                            <div className="space-y-2.5">
                              {(() => {
                                const activeSaved = links.filter(l => l.title.trim() && l.url.trim())
                                const maxClicks = Math.max(1, ...activeSaved.map(l => analyticsData.by_link[l.id] ?? 0))
                                return activeSaved.map(l => {
                                  const count = analyticsData.by_link[l.id] ?? 0
                                  const pct = Math.round((count / maxClicks) * 100)
                                  return (
                                    <div key={l.id}>
                                      <div className="flex items-center justify-between mb-1">
                                        <span className="text-xs font-semibold truncate max-w-[70%]">{l.title}</span>
                                        <span className="text-xs font-bold text-gray-500 dark:text-gray-400">{count}</span>
                                      </div>
                                      <div className="w-full bg-gray-100 dark:bg-gray-800 rounded-full h-2">
                                        <div
                                          className="h-2 rounded-full bg-black dark:bg-white transition-all"
                                          style={{ width: `${pct}%` }}
                                        />
                                      </div>
                                    </div>
                                  )
                                })
                              })()}
                            </div>
                          </div>
                        )}

                        {(analyticsData.by_source?.length ?? 0) > 0 && (
                          <div>
                            <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-1">Where clicks came from (last 30 days)</p>
                            <p className="text-xs text-gray-400 dark:text-gray-500 mb-3">The app or site a visitor was on before your page. Tells you which platform's posts send people here.</p>
                            <div className="space-y-2.5">
                              {(() => {
                                const rows = analyticsData.by_source ?? []
                                const max = Math.max(1, ...rows.map(r => r.clicks))
                                return rows.map(r => (
                                  <div key={r.source}>
                                    <div className="flex items-center justify-between mb-1">
                                      <span className="text-xs font-semibold truncate max-w-[70%]">{r.source}</span>
                                      <span className="text-xs font-bold text-gray-500 dark:text-gray-400">{r.clicks}</span>
                                    </div>
                                    <div className="w-full bg-gray-100 dark:bg-gray-800 rounded-full h-2">
                                      <div className="h-2 rounded-full bg-amber-500 transition-all" style={{ width: `${Math.round((r.clicks / max) * 100)}%` }} />
                                    </div>
                                  </div>
                                ))
                              })()}
                            </div>
                          </div>
                        )}

                        {links.filter(l => l.title.trim() && l.url.trim()).length === 0 && (
                          <p className="text-xs text-gray-400 dark:text-gray-500 text-center">
                            Add and save links to see per-link analytics.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* DOMAIN TAB */}
              {activeTab === 'domain' && (
                <div className="space-y-4">
                  {canUseCustomDomain ? (
                    <div className="bg-surface border border-theme rounded-2xl p-5 space-y-4">
                      <div className="flex items-center gap-2 mb-1">
                        <Globe size={18} strokeWidth={1.75} />
                        <h2 className="text-base font-extrabold">Custom Domain</h2>
                        {customDomainUnlocked && plan === 'free' && (
                          <span className="text-xs font-bold bg-green-100 text-green-700 px-2 py-0.5 rounded-full">Earned via referrals</span>
                        )}
                      </div>
                      <p className="text-xs text-gray-400 dark:text-gray-500 leading-relaxed">
                        Show your page at your own address, like links.yourbrand.com. We switch each domain on by hand: save yours here, and we&apos;ll email you the one DNS record to add.
                      </p>
                      <div>
                        <label htmlFor="bio-domain" className="text-xs font-bold text-gray-500 dark:text-gray-400 block mb-1.5">Your Domain</label>
                        <input id="bio-domain" type="text" inputMode="url" autoCapitalize="none" value={customDomain}
                          onChange={e => setCustomDomain(e.target.value.toLowerCase().replace(/\s/g, ''))}
                          placeholder="links.yourbrand.com"
                          className="w-full px-4 py-2.5 text-sm border border-gray-200 dark:border-gray-600 rounded-xl focus:outline-none focus:border-black transition-all dark:bg-gray-900 dark:text-gray-100" />
                      </div>
                      {savedDomain && (
                        <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed bg-gray-50 dark:bg-gray-800 border border-theme rounded-xl p-4">
                          You asked for <span className="font-bold break-all">{savedDomain}</span>. Until it&apos;s on, your page stays at <span className="break-all">{PUBLIC_BASE}/{savedSlug}</span>.
                        </p>
                      )}
                      <button onClick={handleSaveDomain} disabled={savingDomain || customDomain.trim() === savedDomain}
                        className="px-5 py-2.5 bg-black text-white text-xs font-bold rounded-xl hover:opacity-80 transition-all disabled:opacity-40">
                        {savingDomain ? 'Saving...' : savedDomain && !customDomain.trim() ? 'Remove Domain' : 'Save Domain'}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="bg-black text-white rounded-2xl p-5 md:p-6">
                        <div className="flex items-center gap-2 mb-3">
                          <Globe className="w-6 h-6" strokeWidth={1.5} />
                          <h2 className="text-base font-extrabold">Custom Domain</h2>
                        </div>
                        <p className="text-xs text-gray-400 mb-4 leading-relaxed">
                          Show your page at your own address. It comes with Pro and Agency, or free once 3 people you refer are paying.
                        </p>
                        <div className="bg-white/10 rounded-xl p-4 mb-4">
                          <div className="flex items-center justify-between mb-2">
                            <p className="text-xs font-bold">Referral unlock progress</p>
                            <p className="text-xs font-bold">{payingReferrals} / {CUSTOM_DOMAIN_REFERRAL_THRESHOLD}</p>
                          </div>
                          <div className="w-full bg-white/20 rounded-full h-2.5">
                            <div className="h-2.5 rounded-full bg-white transition-all"
                              style={{ width: `${Math.min((payingReferrals / CUSTOM_DOMAIN_REFERRAL_THRESHOLD) * 100, 100)}%` }} />
                          </div>
                          <p className="text-xs text-gray-400 mt-2">
                            {payingReferrals >= CUSTOM_DOMAIN_REFERRAL_THRESHOLD
                              ? <><CheckCircle2 size={13} strokeWidth={2} className="inline align-text-bottom mr-1" />Unlocked! Refresh to access your custom domain settings.</>
                              : `${CUSTOM_DOMAIN_REFERRAL_THRESHOLD - payingReferrals} more paying referral${CUSTOM_DOMAIN_REFERRAL_THRESHOLD - payingReferrals !== 1 ? 's' : ''} to unlock`}
                          </p>
                        </div>
                        <div className="flex flex-col sm:flex-row items-stretch gap-3">
                          <a href="/settings?tab=Referrals"
                            className="flex-1 text-center py-2.5 bg-white text-black text-xs font-bold rounded-xl hover:opacity-80 transition-all">
                            Get my referral link →
                          </a>
                          <a href="/settings?tab=Plan"
                            className="flex-1 text-center py-2.5 border border-white/30 text-white text-xs font-bold rounded-xl hover:bg-white/10 transition-all">
                            Upgrade to Pro →
                          </a>
                        </div>
                      </div>

                      <div className="bg-surface border border-theme rounded-2xl p-5">
                        <h3 className="text-sm font-extrabold mb-3">How the referral unlock works</h3>
                        <div className="space-y-3">
                          {[
                            { step: '1', text: 'Share your referral link from the Referrals tab in Settings' },
                            { step: '2', text: 'When 3 of your referrals upgrade to a paid plan, custom domain unlocks permanently' },
                            { step: '3', text: 'Come back here, save your domain, and we email you the DNS record to add' },
                          ].map(item => (
                            <div key={item.step} className="flex items-start gap-3">
                              <div className="w-6 h-6 bg-black text-white text-xs font-bold rounded-full flex items-center justify-center flex-shrink-0">
                                {item.step}
                              </div>
                              <p className="text-xs text-gray-600 dark:text-gray-400 leading-relaxed pt-0.5">{item.text}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* DESKTOP PREVIEW */}
            <div className="hidden lg:block">
              <div className="sticky top-6">
                {renderPreviewPanel()}
              </div>
            </div>
          </div>
        </div>
      </div>

      <Toast message={toast?.message ?? ''} type={toast?.type} place="top" />
    </div>
  )
}
