'use client'

import Link from 'next/link'
import { Check } from 'lucide-react'

import { MISSION_IDS, type MissionId } from '@/lib/electronics/missions'
import type { Locale } from '@/lib/i18n/config'
import type { ElectronicsText } from '@/lib/i18n/electronics'
import { cn } from '@/lib/utils'

const fill = (text: string, params: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? ''))

/** «N of 12» with a bar, for the lesson rail. */
export function LessonProgress({ t, done, className }: { t: ElectronicsText; done: number; className?: string }) {
  const total = MISSION_IDS.length
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <div
        className="h-2.5 w-28 overflow-hidden rounded-full border-(length:--stroke-thin) border-outline bg-surface-2"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-label={fill(t.lessons.progressLabel, { done, total })}
      >
        <div
          className="h-full bg-success transition-[width] duration-(--duration) motion-reduce:transition-none"
          style={{ width: `${(done / total) * 100}%` }}
        />
      </div>
      <span className="font-mono text-sm font-bold tabular-nums" data-testid="lessons-progress">
        {fill(t.lessons.progress, { done, total })}
      </span>
    </div>
  )
}

/**
 * The missions as numbered lessons: number, title, a check when done. In the
 * lab each one is a button that opens the mission; elsewhere a link to it.
 */
export function LessonRail({
  t,
  lang,
  done,
  current,
  onChoose,
  wrap = false,
}: {
  t: ElectronicsText
  lang: Locale
  done: Set<string>
  current?: MissionId | 'free'
  onChoose?: (id: MissionId) => void
  /** Wrap into rows instead of scrolling sideways. */
  wrap?: boolean
}) {
  return (
    <ol className={cn('m-0 flex list-none gap-2 p-0', wrap ? 'flex-wrap' : '-mx-1 overflow-x-auto px-1 pt-0.5 pb-1.5')} data-testid="lesson-rail">
      {MISSION_IDS.map((id, i) => {
        const isDone = done.has(id)
        const isCurrent = current === id
        const body = (
          <>
            <span
              className={cn(
                'inline-grid size-7 shrink-0 place-items-center rounded-(--radius-xs) border-(length:--stroke-thin) font-mono text-xs font-bold',
                isDone
                  ? 'border-outline bg-(--ok-bg) text-success'
                  : isCurrent
                    ? 'border-outline bg-card text-foreground'
                    : 'border-border bg-surface-2 text-muted-foreground',
              )}
              aria-hidden="true"
            >
              {isDone ? <Check className="size-4" strokeWidth={3} /> : String(i + 1).padStart(2, '0')}
            </span>
            <span className="whitespace-nowrap">{t.missions[id].title}</span>
            {isDone && <span className="sr-only">({t.lessons.done})</span>}
          </>
        )
        const cls = cn(
          'relative inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-2 rounded-(--radius-pill) border-(length:--stroke-thin) py-1 pr-3.5 pl-1.5 text-sm font-bold no-underline transition-[background-color,box-shadow] duration-(--duration-fast)',
          isCurrent ? 'border-outline bg-primary text-primary-foreground shadow-(--shadow-press)' : 'border-outline bg-card text-foreground hover:bg-surface-2',
        )
        return (
          <li key={id} data-lesson={id} data-done={isDone ? 'true' : 'false'}>
            {onChoose ? (
              <button type="button" className={cls} onClick={() => onChoose(id)} aria-current={isCurrent ? 'true' : undefined}>
                {body}
              </button>
            ) : (
              // One page with twelve query strings: prefetching each would fetch the same lab twelve times.
              <Link className={cls} href={`/${lang}/electronics/lab?mission=${id}`} prefetch={false}>
                {body}
              </Link>
            )}
          </li>
        )
      })}
    </ol>
  )
}
