import { useState } from 'react'
import { MessageSquareText } from 'lucide-react'
import { getSavedMessageLang, setSavedMessageLang, smsHref, whatsappHref } from '@/lib/messaging'
import type { MessageLang } from '@/lib/types'
import { cn } from '@/lib/utils'

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.87 9.87 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm5.78 14.07c-.24.68-1.42 1.31-1.95 1.39-.5.07-1.14.1-1.84-.12-.42-.14-.97-.32-1.67-.62-2.94-1.27-4.86-4.24-5.01-4.44-.15-.2-1.2-1.59-1.2-3.04 0-1.45.76-2.16 1.03-2.45.27-.29.59-.37.78-.37h.57c.18 0 .43-.07.67.51.24.59.84 2.04.91 2.19.07.15.12.32.02.52-.1.2-.15.32-.29.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.29.77 1.27 1.65 2.06 1.14 1.01 2.09 1.33 2.39 1.47.29.15.46.12.64-.07.17-.2.73-.86.93-1.15.2-.29.39-.24.66-.15.27.1 1.71.81 2.01.95.29.15.49.22.56.34.07.12.07.71-.17 1.39Z" />
    </svg>
  )
}

const LANGS: { id: MessageLang; label: string }[] = [
  { id: 'en', label: 'EN' },
  { id: 'hi', label: 'हिं' },
  { id: 'both', label: 'EN+हिं' },
]

export function LangPicker({ value, onChange }: { value: MessageLang; onChange: (lang: MessageLang) => void }) {
  return (
    <div className="inline-flex rounded-lg border border-line-soft bg-ink/70 p-0.5 text-[11px]" role="group" aria-label="Message language">
      {LANGS.map((l) => (
        <button
          key={l.id}
          type="button"
          onClick={() => {
            setSavedMessageLang(l.id)
            onChange(l.id)
          }}
          className={cn(
            'cursor-pointer rounded-md px-2 py-1 font-medium transition-colors',
            value === l.id ? 'bg-iron text-white' : 'text-dim hover:text-silver',
          )}
        >
          {l.label}
        </button>
      ))}
    </div>
  )
}

export function MessageButtons({
  phone,
  text,
  getText,
  showLangToggle = false,
  variant = 'compact',
  context = 'reminder',
  className,
}: {
  phone: string | null | undefined
  text?: string
  getText?: (lang: MessageLang) => string
  showLangToggle?: boolean
  variant?: 'compact' | 'labeled'
  context?: string
  className?: string
}) {
  const [lang, setLang] = useState<MessageLang>(() => getSavedMessageLang())
  const resolvedText = getText ? getText(lang) : (text ?? '')
  const wa = whatsappHref(phone, resolvedText)
  const sms = smsHref(phone, resolvedText)
  if (!wa || !sms) return null

  const base =
    'inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap transition-colors select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
  const waStyle = 'border border-lime/25 bg-lime/[0.08] text-lime hover:border-lime/45 hover:bg-lime/[0.16]'
  const smsStyle = 'border border-line bg-steel/60 text-silver hover:border-hover-line hover:bg-iron hover:text-white'

  if (variant === 'labeled') {
    return (
      <div className={cn('flex flex-wrap items-center gap-2', className)}>
        {showLangToggle && getText ? <LangPicker value={lang} onChange={setLang} /> : null}
        <a
          href={wa}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(base, waStyle, 'h-9 gap-1.5 rounded-[10px] px-3 text-[13px]')}
          title={`WhatsApp ${context}`}
        >
          <WhatsAppIcon className="size-4" />
          WhatsApp
        </a>
        <a
          href={sms}
          className={cn(base, smsStyle, 'h-9 gap-1.5 rounded-[10px] px-3 text-[13px]')}
          title={`Text / SMS ${context}`}
        >
          <MessageSquareText className="size-3.5" />
          Text / SMS
        </a>
      </div>
    )
  }

  return (
    <div className={cn('flex shrink-0 items-center gap-1.5', className)}>
      {showLangToggle && getText ? <LangPicker value={lang} onChange={setLang} /> : null}
      <a
        href={wa}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(base, waStyle, 'size-9 rounded-[10px]')}
        aria-label={`WhatsApp ${context}`}
        title={`WhatsApp ${context}`}
      >
        <WhatsAppIcon className="size-4" />
      </a>
      <a
        href={sms}
        className={cn(base, smsStyle, 'size-9 rounded-[10px]')}
        aria-label={`Text / SMS ${context}`}
        title={`Text / SMS ${context}`}
      >
        <MessageSquareText className="size-3.5" />
      </a>
    </div>
  )
}
