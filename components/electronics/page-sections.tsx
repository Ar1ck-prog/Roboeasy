'use client'

import { type ReactNode, useEffect, useRef, useState } from 'react'
import { ArrowUp } from 'lucide-react'

import { cn } from '@/lib/utils'

/**
 * A long page cut into numbered sections (01, 02, …) with a sticky row of
 * anchors under the site header that marks the section on screen, a skip
 * link to the main part, and «back to top» at the end.
 */

export interface PageSection {
  id: string
  label: string
}

const num = (i: number) => String(i + 1).padStart(2, '0')

/** Room for the anchor row when a section is jumped to (the page's scroll-padding already makes room for the header). */
export const sectionScroll = 'scroll-mt-16'

/** The number badge of a section: a small brick with a thick outline. */
export function SectionNumber({ n, className }: { n: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-grid h-9 min-w-11 shrink-0 place-items-center rounded-(--radius-sm) border-(length:--stroke) border-outline bg-(--yellow) px-1.5 font-mono text-base font-bold text-(--on-yellow) shadow-(--shadow-press)',
        className,
      )}
    >
      {num(n - 1)}
    </span>
  )
}

/** A numbered section with its heading and a short lead. */
export function NumberedSection({
  id,
  n,
  title,
  lead,
  children,
  className,
}: {
  id: string
  n: number
  title: string
  lead?: string
  children: ReactNode
  className?: string
}) {
  return (
    // tabIndex -1: a skip link or an anchor moves the keyboard focus here, not only the scroll.
    <section id={id} tabIndex={-1} aria-labelledby={`${id}-title`} className={cn('grid gap-4 outline-none', sectionScroll, className)} data-section={id}>
      <header className="grid gap-1.5">
        <h2 id={`${id}-title`} className="m-0 flex items-center gap-3 text-2xl md:text-3xl">
          <SectionNumber n={n} />
          {title}
        </h2>
        {lead && <p className="m-0 max-w-3xl text-muted-foreground">{lead}</p>}
      </header>
      {children}
    </section>
  )
}

/**
 * The section being read: the last one whose top has passed the bottom edge of
 * the anchor row (or the last one at the very bottom of the page). Follows the
 * scroll on the next animation frame; a click marks its target at once.
 */
function useCurrentSection(ids: string[], nav: React.RefObject<HTMLElement | null>) {
  const [current, setCurrent] = useState(ids[0] ?? '')
  const key = ids.join('|')
  useEffect(() => {
    const list = key.split('|')
    let frame = 0
    const update = () => {
      frame = 0
      const line = (nav.current?.getBoundingClientRect().bottom ?? 140) + 40
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4
      let pick = list[0]
      for (const id of list) {
        const el = document.getElementById(id)
        if (el && el.getBoundingClientRect().top <= line) pick = id
      }
      setCurrent(atBottom ? list[list.length - 1] : pick)
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [key, nav])
  return [current, setCurrent] as const
}

/** The sticky anchor row. On a phone it scrolls sideways. */
export function SectionNav({ sections, label }: { sections: PageSection[]; label: string }) {
  const ref = useRef<HTMLElement>(null)
  const [current, setCurrent] = useCurrentSection(
    sections.map((s) => s.id),
    ref,
  )
  return (
    // min-w-0: as a grid item the row must not grow to the width of its pills (it scrolls instead).
    <nav ref={ref} aria-label={label} className="sticky top-(--header-h) z-40 min-w-0 border-b-(length:--stroke-thin) border-border bg-(--bg)/92 py-2 backdrop-blur-sm">
      <ol className="m-0 flex list-none gap-1.5 overflow-x-auto p-0 pb-0.5">
        {sections.map((s, i) => {
          const on = s.id === current
          return (
            <li key={s.id} className="shrink-0">
              <a
                href={`#${s.id}`}
                onClick={() => setCurrent(s.id)}
                aria-current={on ? 'location' : undefined}
                className={cn(
                  'inline-flex min-h-9 items-center gap-2 rounded-(--radius-pill) border-(length:--stroke-thin) px-3 text-sm font-extrabold whitespace-nowrap no-underline transition-colors',
                  on
                    ? 'border-outline bg-card text-foreground shadow-(--shadow-press)'
                    : 'border-transparent text-muted-foreground hover:bg-surface-2 hover:text-foreground',
                )}
                data-nav={s.id}
              >
                <span className={cn('font-mono text-xs', on ? 'text-foreground' : 'text-muted-foreground')}>{num(i)}</span>
                {s.label}
              </a>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

/** A skip link to a part of the page; shows when it gets keyboard focus. */
export function SkipLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="skip-link" href={href}>
      {children}
    </a>
  )
}

export function BackToTop({ label }: { label: string }) {
  return (
    <a
      href="#main"
      className="inline-flex min-h-10 w-fit items-center gap-2 rounded-(--radius-pill) border-(length:--stroke-thin) border-outline bg-card px-4 text-sm font-extrabold text-foreground no-underline shadow-(--shadow-press) hover:bg-surface-2"
    >
      <ArrowUp className="size-4" aria-hidden="true" />
      {label}
    </a>
  )
}
