'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AlertTriangle, Box, FlaskConical } from 'lucide-react'

import { buttonVariants } from '@/components/ui/button'
import { BOARD_FACTS, formatFacts } from '@/lib/electronics/board-facts'
import type { BoardId } from '@/lib/electronics/board'
import type { Locale } from '@/lib/i18n/config'
import type { ElectronicsText } from '@/lib/i18n/electronics'
import { cn } from '@/lib/utils'

const labHref = (lang: Locale, id: BoardId) => `/${lang}/electronics/lab${id === 'esp32' ? '?board=esp32' : ''}`

/**
 * The boards side by side: a real table on wide screens, a card per board on a
 * phone. A row opens that board's 3D page; «Open in the lab» puts it on the bench.
 * The 3.3 V / 5 V note sits right under it.
 */
export function BoardCompare({ t, lang, current }: { t: ElectronicsText; lang: Locale; current: BoardId }) {
  const router = useRouter()
  const c = t.compare
  const rows = BOARD_FACTS.map((f) => ({ f, cells: formatFacts(f, c.units, lang) }))
  const cols = ['logic', 'clock', 'memory', 'pins', 'adc', 'wireless'] as const

  return (
    <div className="grid gap-4">
      <div className="relative hidden overflow-x-auto rounded-(--radius-lg) border-(length:--stroke) border-outline bg-card shadow-(--shadow-hard) lg:block">
        <table className="w-full border-collapse text-sm" data-testid="board-compare">
          <caption className="border-b border-border px-4 py-3 text-left text-muted-foreground">{c.caption}</caption>
          <thead>
            <tr className="bg-surface-2">
              <th scope="col" className="px-4 py-2.5 text-left font-extrabold">
                {c.cols.board}
              </th>
              {cols.map((k) => (
                <th key={k} scope="col" className="px-3 py-2.5 text-left font-extrabold whitespace-nowrap">
                  {c.cols[k]}
                </th>
              ))}
              <th scope="col" className="px-3 py-2.5 text-left font-extrabold">
                {c.cols.use}
              </th>
              <th scope="col" className="px-3 py-2.5">
                <span className="sr-only">{c.toLab}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ f, cells }) => {
              const here = f.id === current
              return (
                <tr
                  key={f.id}
                  onClick={(e) => {
                    // The links in the row do their own thing.
                    if ((e.target as HTMLElement).closest('a')) return
                    router.push(`/${lang}/electronics/${f.id}`)
                  }}
                  className={cn('cursor-pointer border-t border-border transition-colors hover:bg-surface-2', here && 'bg-(--ok-bg)/60')}
                  data-board-row={f.id}
                >
                  <th scope="row" className="px-4 py-3 text-left align-top">
                    <Link href={`/${lang}/electronics/${f.id}`} className="font-extrabold text-foreground" aria-current={here ? 'page' : undefined}>
                      {f.name}
                    </Link>
                    {here && <span className="mt-1 block text-xs font-bold text-muted-foreground">{c.current}</span>}
                  </th>
                  {cols.map((k) => (
                    <td
                      key={k}
                      className={cn(
                        'px-3 py-3 align-top',
                        k === 'logic' && 'font-mono font-bold',
                        (k === 'clock' || k === 'memory') && 'font-mono whitespace-nowrap',
                      )}
                    >
                      {k === 'logic' ? <LogicChip volts={f.logicV} text={cells.logic} /> : cells[k]}
                    </td>
                  ))}
                  <td className="max-w-56 px-3 py-3 align-top text-muted-foreground">{c.use[f.id]}</td>
                  <td className="px-3 py-3 text-right align-top">
                    <Link href={labHref(lang, f.id)} className={buttonVariants({ size: 'sm', className: 'whitespace-nowrap' })}>
                      <FlaskConical aria-hidden="true" />
                      {c.toLab}
                    </Link>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* A phone or a tablet: one card per board. */}
      <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 lg:hidden" aria-label={c.title}>
        {rows.map(({ f, cells }) => (
          <li key={f.id} className={cn('card grid gap-3 p-4', f.id === current && 'bg-(--ok-bg)')} data-board-card={f.id}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="m-0 text-lg">{f.name}</h3>
              <LogicChip volts={f.logicV} text={cells.logic} />
            </div>
            <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
              {(['clock', 'memory', 'pins', 'adc', 'wireless'] as const).map((k) => (
                <div key={k} className="contents">
                  <dt className="font-bold text-muted-foreground">{c.cols[k]}</dt>
                  <dd className="m-0 font-bold">{cells[k]}</dd>
                </div>
              ))}
            </dl>
            <p className="m-0 text-sm text-muted-foreground">{c.use[f.id]}</p>
            <div className="flex flex-wrap gap-2">
              {f.id !== current && (
                <Link href={`/${lang}/electronics/${f.id}`} className={buttonVariants({ size: 'sm' })}>
                  <Box aria-hidden="true" />
                  {c.open3d}
                </Link>
              )}
              <Link href={labHref(lang, f.id)} className={buttonVariants({ size: 'sm', variant: f.id === current ? 'primary' : 'secondary' })}>
                <FlaskConical aria-hidden="true" />
                {c.toLab}
              </Link>
            </div>
          </li>
        ))}
      </ul>

      <aside
        className="flex gap-3 rounded-(--radius-md) border-(length:--stroke-thin) border-outline bg-(--warn-bg) p-4 text-(--warn-text)"
        data-testid="logic-warning"
      >
        <AlertTriangle className="mt-0.5 size-6 shrink-0" aria-hidden="true" />
        <div className="grid gap-1">
          <h3 className="m-0 text-base text-(--warn-text)">{c.warnTitle}</h3>
          <p className="m-0 text-sm">{c.warnText}</p>
        </div>
      </aside>
    </div>
  )
}

/** The logic level as a coloured chip: 5 V and 3.3 V must not be mixed up. */
function LogicChip({ volts, text }: { volts: number; text: string }) {
  return (
    <span
      className={cn(
        'inline-flex w-fit items-center rounded-(--radius-pill) border-(length:--stroke-thin) border-outline px-2.5 py-0.5 font-mono text-sm font-bold whitespace-nowrap',
        volts >= 5 ? 'bg-(--yellow) text-(--on-yellow)' : 'bg-card text-foreground',
      )}
    >
      {text}
    </span>
  )
}
