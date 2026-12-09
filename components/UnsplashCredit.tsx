'use client'
import { Camera } from 'lucide-react'
import VideoPeek from '@/components/VideoPeek'

/**
 * Parses a media_urls array and renders:
 *  - A small landscape image thumbnail (media_urls[0])
 *  - A "Photo by X on Unsplash" attribution link (media_urls[1]) when present
 *
 * Format of media_urls[1]: "Photo by John Doe on Unsplash | https://unsplash.com/@johndoe"
 *
 * Required by Unsplash API guidelines for any application displaying their photos.
 */

interface Props {
  mediaUrls: string[] | null | undefined
  /** 'sm' = compact thumbnail (queue cards), 'md' = slightly larger (calendar panel) */
  size?: 'sm' | 'md'
  /** Only the credit line, where the photo is already shown (Compose's thumbnails). */
  creditOnly?: boolean
}

function parseAttribution(raw: string): { name: string; url: string } | null {
  const match = raw.match(/^Photo by (.+) on Unsplash \| (.+)$/)
  if (!match) return null
  return { name: match[1].trim(), url: match[2].trim() }
}

export default function UnsplashCredit({ mediaUrls, size = 'sm', creditOnly = false }: Props) {
  if (!mediaUrls || mediaUrls.length === 0) return null

  const imageUrl    = mediaUrls[0]
  const attrRaw     = mediaUrls[1] ?? ''
  const attribution = attrRaw.startsWith('Photo by') ? parseAttribution(attrRaw) : null

  // Safety: only render if imageUrl looks like a URL
  if (!imageUrl || !imageUrl.startsWith('http')) return null

  // Required by Unsplash API guidelines
  const credit = attribution && (
    <p className="mt-1 text-[10px] text-gray-400 dark:text-gray-500">
      <Camera size={10} strokeWidth={2} className="inline -mt-0.5 mr-0.5" />{' '}
      <a
        href={`${attribution.url}?utm_source=socialmate&utm_medium=referral`}
        target="_blank"
        rel="noopener noreferrer"
        className="underline hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
      >
        {attribution.name}
      </a>
      {' '}on{' '}
      <a
        href="https://unsplash.com?utm_source=socialmate&utm_medium=referral"
        target="_blank"
        rel="noopener noreferrer"
        className="underline hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
      >
        Unsplash
      </a>
    </p>
  )
  if (creditOnly) return credit || null

  const imgClass = size === 'md'
    ? 'w-full h-28 object-cover rounded-lg'
    : 'w-full h-20 object-cover rounded-lg'

  // A video in an <img> showed as a broken "Post image" in Queue and Calendar.
  // VideoPeek loads nothing until the viewer presses play.
  if (/\.(mp4|mov|m4v|webm)$/i.test(imageUrl.split('?')[0])) {
    return <VideoPeek src={imageUrl} />
  }

  return (
    <div className="mt-2.5">
      {/* Thumbnail */}
      <div className="relative overflow-hidden rounded-lg">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={attribution ? `Photo by ${attribution.name} on Unsplash` : 'Post image'}
          className={imgClass}
          loading="lazy"
        />
      </div>

      {credit}
    </div>
  )
}
