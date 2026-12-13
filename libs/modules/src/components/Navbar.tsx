import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import { Brand } from './Brand'
import { labels, type Website, type Section } from '@config/website'

export default function Navbar({
  design,
  order,
  preview,
}: {
  design: Website
  order: Section[]
  preview?: () => void
}) {
  const [open, setOpen] = useState(false)
  const links = order.filter((id) => labels[id])
  return (
    <header
      className="club-header"
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false)
      }}
    >
      <div className="club-wrap">
        <a href="#top" onClick={() => setOpen(false)}>
          <Brand design={design} />
        </a>
        <nav aria-label="Main navigation" className={open ? 'expanded' : ''}>
          {links.map((id) => (
            <a key={id} href={'#' + id} onClick={() => setOpen(false)}>
              {labels[id]}
            </a>
          ))}
        </nav>
        {preview ? (
          <button aria-label="Close preview" className="preview-close" onClick={preview}>
            <X size={16} />
            <span>Close preview</span>
          </button>
        ) : (
          <Link className="staff-link" to="/admin">
            Staff login <ArrowUpRight size={16} />
          </Link>
        )}
        {!!links.length && (
          <button
            className="nav-toggle"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        )}
      </div>
    </header>
  )
}
