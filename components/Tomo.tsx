// Tomo, the SocialMate mascot. Static SVGs in public/tomo/, written by
// scripts/tomo/export-web.mjs; nothing is drawn at runtime.
export type TomoName =
  | 'idle' | 'idle-blink' | 'talk' | 'talk-blink' | 'happy' | 'wink' | 'surprised' | 'smug'
  | 'sleepy' | 'thinking' | 'excited' | 'love' | 'proud' | 'celebrating' | 'confused'
  | 'streamer' | 'streamer-happy' | 'laptop' | 'laptop-thinking' | 'laptop-excited'
  | 'phone-recording' | 'desk' | 'desk-celebrating' | 'desk-sleepy'

const WIDE: TomoName[] = ['desk', 'desk-celebrating', 'desk-sleepy']

export default function Tomo({ name, size = 96, className = '', alt }: {
  name: TomoName
  /** Height in px; desk scenes are 1.5x as wide. */
  size?: number
  className?: string
  /** Empty by default: Tomo is decoration next to text that already says it. */
  alt?: string
}) {
  const w = WIDE.includes(name) ? Math.round(size * 1.5) : size
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/tomo/${name}.svg`} width={w} height={size} alt={alt ?? ''} aria-hidden={alt ? undefined : true}
    loading="lazy" decoding="async" className={`select-none pointer-events-none ${className}`} draggable={false} />
}
