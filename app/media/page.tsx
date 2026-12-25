'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import Sidebar from '@/components/Sidebar'
import Toast from '@/components/Toast'
import { useI18n } from '@/contexts/I18nContext'
import Link from 'next/link'
import { MEDIA_ALLOWED_TYPES, MEDIA_MAX_BYTES, uploadMediaFile } from '@/lib/media-upload'
import { Check, FolderOpen, ImagePlus, Loader2, Video, X as CloseIcon } from 'lucide-react'

function SkeletonBox({ className }: { className?: string }) {
  return <div className={`bg-gray-100 dark:bg-gray-800 rounded-xl animate-pulse ${className}`} />
}

const FILTERS = ['All', 'Images', 'Videos']
const MAX_FILE_SIZE_MB = MEDIA_MAX_BYTES / 1024 ** 2
/** Tiles drawn at once. Each picture is a download, and storage charges for those. */
const SHOWN_AT_ONCE = 24

/** One stored file, from /api/media. `name` is only known for files added on this page. */
type LibraryFile = { path: string; url: string; name: string | null; bytes: number; type: string; at: string }

const label = (f: LibraryFile) =>
  f.name ?? `${f.type.startsWith('image/') ? 'Picture' : 'Video'}, ${new Date(f.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`

export default function MediaLibrary() {
  const [files, setFiles] = useState<LibraryFile[]>([])
  const [used, setUsed] = useState(0)
  const [limit, setLimit] = useState(0)
  const [shown, setShown] = useState(SHOWN_AT_ONCE)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [filter, setFilter] = useState('All')
  const [copied, setCopied] = useState<string | null>(null)
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [selectedFile, setSelectedFile] = useState<LibraryFile | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const router = useRouter()
  const { t } = useI18n()

  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    clearTimeout(toastTimer.current)
    setToast({ message, type })
    toastTimer.current = setTimeout(() => setToast(null), type === 'error' ? 8000 : 3000)
  }, [])

  const load = useCallback(async () => {
    const res = await fetch('/api/media').catch(() => null)
    if (res?.status === 401) { router.push('/login?redirect=/media'); return }
    const data = await res?.json().catch(() => null)
    if (res?.ok && data) { setFiles(data.files); setUsed(data.used); setLimit(data.limit) }
    else showToast(data?.error ?? 'Your files did not load. Refresh to try again.', 'error')
    setLoading(false)
  }, [router, showToast])

  useEffect(() => { void load() }, [load])

  // The panel opens above the tiles, out of sight of a press further down.
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => { if (selectedFile) panel.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [selectedFile])

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || [])
    e.target.value = ''
    if (!selected.length) return

    const invalid   = selected.filter(f => !MEDIA_ALLOWED_TYPES.includes(f.type))
    const oversized = selected.filter(f => f.size > MEDIA_MAX_BYTES)
    if (invalid.length) { showToast(`Unsupported file type: ${invalid.map(f => f.name).join(', ')}`, 'error'); return }
    if (oversized.length) { showToast(`File too large (max ${MAX_FILE_SIZE_MB}MB): ${oversized.map(f => f.name).join(', ')}`, 'error'); return }

    setUploading(true)
    const { data: { user } } = await supabase.auth.getUser()
    let added = 0, refused = ''
    for (const file of selected) {
      const up = await uploadMediaFile(file)
      if (!up.ok) { refused ||= `${file.name}: ${up.error}`; continue }
      added++
      // Its name. The file shows without one too, so a miss here loses nothing else.
      const { error } = await supabase.from('media_items').insert({
        user_id: user?.id, filename: file.name, storage_path: up.path, url: up.url, mime_type: file.type, size_bytes: up.bytes,
      })
      if (error) console.warn('[media] name not saved:', error.message)
    }
    await load()
    setUploading(false)
    if (refused) showToast(refused, 'error')
    else showToast(`${added} file${added !== 1 ? 's' : ''} uploaded`, 'success')
  }

  const handleDelete = async (file: LibraryFile) => {
    setDeleting(file.path)
    const res = await fetch('/api/media', {
      method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: file.path }),
    }).catch(() => null)
    const data = await res?.json().catch(() => null)
    setDeleting(null)
    setConfirmDelete(null)
    if (!res?.ok) { showToast(data?.error ?? 'That file was not deleted. Try again.', 'error'); return }
    setFiles(prev => prev.filter(f => f.path !== file.path))
    setUsed(prev => prev - file.bytes)
    if (selectedFile?.path === file.path) setSelectedFile(null)
    showToast('File deleted', 'success')
  }

  const handleCopy = (url: string, path: string) => {
    navigator.clipboard.writeText(url)
    setCopied(path)
    setTimeout(() => setCopied(null), 2000)
  }

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes}B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`
    if (bytes < 1024 ** 3) return `${(bytes / (1024 * 1024)).toFixed(1)}MB`
    return `${(bytes / 1024 ** 3).toFixed(2)}GB`
  }

  const filtered = files.filter(f => {
    if (filter === 'Images') return f.type.startsWith('image/')
    if (filter === 'Videos') return f.type.startsWith('video/')
    return true
  })

  const storagePercent = limit ? Math.min((used / limit) * 100, 100) : 0

  return (
    <div className="min-h-dvh bg-theme flex">
      <Sidebar />
      <div className="md:ml-56 flex-1 min-w-0 p-4 md:p-8">
        <div className="max-w-5xl mx-auto">

          {/* HEADER */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">{t('app_media.title')}</h1>
              <p className="text-sm text-gray-400 dark:text-gray-500 mt-0.5">
                {files.length} file{files.length !== 1 ? 's' : ''} · {formatSize(used)} used
              </p>
            </div>
            <div className="self-start sm:self-auto">
              <input ref={inputRef} type="file" multiple accept="image/*,video/*"
                onChange={handleUpload} className="hidden" id="media-upload" />
              <label htmlFor="media-upload"
                className={`inline-block bg-black text-white text-xs font-bold px-4 py-2.5 rounded-xl hover:opacity-80 transition-all cursor-pointer ${uploading ? 'opacity-50 pointer-events-none' : ''}`}>
                {uploading ? <span className="inline-flex items-center gap-1.5"><Loader2 size={13} strokeWidth={2} className="animate-spin" /> {t('app_media.uploading')}</span> : `+ ${t('app_media.upload')}`}
              </label>
            </div>
          </div>

          {/* STORAGE BAR */}
          <div className="bg-surface border border-theme rounded-2xl p-4 mb-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-gray-500 dark:text-gray-400">Storage Used</span>
              <span className="text-xs font-bold text-gray-700 dark:text-gray-300">
                {formatSize(used)}{limit ? ` / ${limit / 1024 ** 3}GB` : ''}
              </span>
            </div>
            <div className="w-full bg-gray-100 dark:bg-gray-800 rounded-full h-2">
              <div className={`h-2 rounded-full transition-all ${
                storagePercent > 90 ? 'bg-red-500' :
                storagePercent > 70 ? 'bg-yellow-400' : 'bg-black'
              }`} style={{ width: `${storagePercent}%` }} />
            </div>
            {storagePercent > 90 && (
              <div className="flex items-center justify-between mt-2">
                <p className="text-xs text-red-500 font-semibold">Storage almost full</p>
                <Link href="/settings?tab=Plan" className="text-xs font-bold text-black underline">
                  Upgrade →
                </Link>
              </div>
            )}
          </div>

          {/* FILTER + UPLOAD ZONE */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-6">
            <div className="flex items-center gap-1 bg-surface border border-theme rounded-2xl p-1">
              {FILTERS.map(f => (
                <button key={f} onClick={() => setFilter(f)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                    filter === f ? 'bg-black text-white' : 'text-gray-500 dark:text-gray-400 hover:text-black dark:hover:text-white'
                  }`}>
                  {f}
                </button>
              ))}
            </div>
          </div>

          {/* DROP ZONE */}
          <label htmlFor="media-upload"
            className="block border-2 border-dashed border-gray-200 dark:border-gray-600 rounded-2xl p-6 md:p-8 text-center mb-6 hover:border-gray-400 transition-all cursor-pointer group">
            <ImagePlus className="w-8 h-8 mx-auto mb-2 text-gray-400 group-hover:scale-110 transition-transform" strokeWidth={1.5} />
            <p className="text-sm font-bold text-gray-500 dark:text-gray-400">Drop files here or click to upload</p>
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">Images and videos · Max {MAX_FILE_SIZE_MB}MB per file</p>
          </label>

          {/* FILE DETAIL PANEL */}
          {selectedFile && (
            <div ref={panel} className="scroll-mt-20 bg-surface border border-theme-md rounded-2xl p-4 mb-6 flex flex-col sm:flex-row gap-4">
              <div className="w-full sm:w-32 h-32 bg-gray-50 dark:bg-gray-800 rounded-xl overflow-hidden flex-shrink-0">
                {selectedFile.type.startsWith('image/') ? (
                  <img src={selectedFile.url} alt={label(selectedFile)} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center"><Video className="w-8 h-8 text-gray-400" strokeWidth={1.5} /></div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold truncate mb-1">{label(selectedFile)}</p>
                <p className="text-xs text-gray-400 dark:text-gray-500 mb-3">{formatSize(selectedFile.bytes)}</p>
                <div className="flex flex-wrap gap-2">
                  <Link href={`/compose?media=${encodeURIComponent(selectedFile.url)}`}
                    className="text-xs font-bold px-3 py-1.5 border border-black bg-black text-white rounded-xl hover:opacity-80 transition-all">
                    Use in a post
                  </Link>
                  <button onClick={() => handleCopy(selectedFile.url, selectedFile.path)}
                    className={`text-xs font-bold px-3 py-1.5 rounded-xl border transition-all ${
                      copied === selectedFile.path
                        ? 'bg-green-500 text-white border-green-500'
                        : 'border-gray-200 dark:border-gray-600 hover:border-gray-400'
                    }`}>
                    {copied === selectedFile.path ? `✓ ${t('app_common.copied')}` : t('app_media.copy_url')}
                  </button>
                  {confirmDelete === selectedFile.path ? (
                    <>
                      <button onClick={() => handleDelete(selectedFile)}
                        disabled={deleting === selectedFile.path}
                        className="text-xs font-bold px-3 py-1.5 bg-red-500 text-white rounded-xl hover:opacity-80 transition-all disabled:opacity-50 flex items-center gap-1.5">
                        {deleting === selectedFile.path
                          ? <><div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />{t('app_common.deleting')}</>
                          : t('app_common.confirm')}
                      </button>
                      <button onClick={() => setConfirmDelete(null)}
                        className="text-xs font-bold px-3 py-1.5 border border-gray-200 dark:border-gray-600 rounded-xl hover:border-gray-400 transition-all">
                        {t('app_common.cancel')}
                      </button>
                    </>
                  ) : (
                    <button onClick={() => setConfirmDelete(selectedFile.path)}
                      className="text-xs font-bold px-3 py-1.5 border border-red-200 text-red-400 rounded-xl hover:border-red-400 transition-all">
                      {t('app_media.delete_file')}
                    </button>
                  )}
                  <button onClick={() => { setSelectedFile(null); setConfirmDelete(null) }}
                    className="text-xs font-bold px-3 py-1.5 border border-gray-200 rounded-xl hover:border-gray-400 transition-all ml-auto">
                    <CloseIcon className="inline w-3 h-3 align-text-bottom mr-1" strokeWidth={2} />{t('app_common.close')}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* GRID */}
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4">
              {[1,2,3,4,5,6,7,8].map(i => <SkeletonBox key={i} className="aspect-square" />)}
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-surface border border-theme rounded-2xl p-12 text-center">
              <FolderOpen className="w-10 h-10 mx-auto mb-3 text-gray-300 dark:text-gray-600" strokeWidth={1.5} />
              <p className="text-sm font-bold mb-1">
                {filter === 'All' ? t('app_media.no_media') : `No ${filter.toLowerCase()} yet`}
              </p>
              <p className="text-xs text-gray-400 dark:text-gray-500">{t('app_media.no_media_sub')}</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4">
              {filtered.slice(0, shown).map(file => {
                const isSelected = selectedFile?.path === file.path
                return (
                  <button
                    key={file.path}
                    onClick={() => {
                      setSelectedFile(isSelected ? null : file)
                      setConfirmDelete(null)
                    }}
                    className={`bg-surface border-2 rounded-2xl overflow-hidden transition-all text-left w-full ${
                      isSelected ? 'border-black' : 'border-theme hover:border-gray-300'
                    }`}>
                    <div className="aspect-square bg-gray-50 dark:bg-gray-800 relative overflow-hidden">
                      {file.type.startsWith('image/') ? (
                        <img src={file.url} alt={label(file)} loading="lazy" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Video className="w-8 h-8 text-gray-400" strokeWidth={1.5} />
                        </div>
                      )}
                      {isSelected && (
                        <div className="absolute top-2 right-2 w-5 h-5 bg-black rounded-full flex items-center justify-center">
                          <Check className="w-3 h-3 text-white" strokeWidth={3} />
                        </div>
                      )}
                    </div>
                    <div className="p-2.5">
                      <p className="text-xs font-semibold text-gray-700 dark:text-gray-300 truncate">{label(file)}</p>
                      <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{formatSize(file.bytes)}</p>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
          {filtered.length > shown && (
            <button onClick={() => setShown(n => n + SHOWN_AT_ONCE)}
              className="block mx-auto mt-6 text-xs font-bold px-5 py-3 border border-theme rounded-xl hover:border-gray-400 transition-all">
              Show more ({filtered.length - shown} left)
            </button>
          )}
        </div>
      </div>

      <Toast message={toast?.message ?? ''} type={toast?.type} />
    </div>
  )
}
