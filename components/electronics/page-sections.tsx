'use client'

import { type ReactNode, useEffect, useState } from 'react'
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

/** Sections get room for the sticky header and the anchor row when jumped to. */
export const sectionScroll = 'scroll-mt-[calc(var(--header-h)+72px)]'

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
    <section id={id} aria-labelledby={`${id}-title`} className={cn('grid gap-4', sectionScroll, className)} data-section={id}>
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

/** The id of the section that is on screen, from an IntersectionObserver; a click marks its target at once. */
function useCurrentSection(ids: string[]) {
  const [current, setCurrent] = useState(ids[0] ?? '')
  const key = ids.join('|')
  useEffect(() => {
    const list = key.split('|')
    const visible = new Map<string, number>()
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) visible.set(e.target.id, e.isIntersecting ? e.intersectionRatio : 0)
        // The first section (in page order) that is on screen wins; at the very bottom, the last one.
        const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4
        const first = atBottom ? list[list.length - 1] : list.find((id) => (visible.get(id) ?? 0) > 0)
        if (first) setCurrent(first)
      },
      // A band under the header and the anchor row: a section counts while it crosses it.
      { rootMargin: '-140px 0px -45% 0px', threshold: [0, 0.01, 0.25, 0.5] },
    )
    for (const id of list) {
      const el = document.getElementById(id)
      if (el) io.observe(el)
    }
    return () => io.disconnect()
  }, [key])
  return [current, setCurrent] as const
}

/** The sticky anchor row. On a phone it scrolls sideways. */
export function SectionNav({ sections, label }: { sections: PageSection[]; label: string }) {
  const [current, setCurrent] = useCurrentSection(sections.map((s) => s.id))
  return (
    <nav
      aria-label={label}
      className="sticky top-(--header-h) z-40 -mx-(--gutter) border-b-(length:--stroke-thin) border-border bg-(--bg)/92 px-(--gutter) py-2 backdrop-blur-sm"
    >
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
