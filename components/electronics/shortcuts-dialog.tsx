'use client'

import { useEffect } from 'react'
import { Keyboard } from 'lucide-react'

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Hint } from '@/components/ui/tooltip'
import { typingTarget } from '@/lib/electronics/scene-keys'
import type { ElectronicsText } from '@/lib/i18n/electronics'
import { cn } from '@/lib/utils'

type Group = 'scene' | 'bench' | 'edit' | 'other'

/** «Keyboard shortcuts»: a dialog with the keys of a page, opened by its button or by «?». */
export function ShortcutsDialog({
  t,
  open,
  onOpenChange,
  groups,
}: {
  t: ElectronicsText
  open: boolean
  onOpenChange: (open: boolean) => void
  groups: Group[]
}) {
  // «?» opens the help from anywhere on the page, except while typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '?' || e.ctrlKey || e.metaKey || e.altKey || typingTarget(e.target)) return
      e.preventDefault()
      onOpenChange(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onOpenChange])

  const k = t.keys
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={k.close} className="max-w-xl" data-testid="shortcuts-dialog">
        <DialogHeader>
          <DialogTitle>{k.title}</DialogTitle>
          <DialogDescription>{k.lead}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          {groups.map((g) => (
            <section key={g} className="grid gap-2">
              <h3 className="m-0 text-xs font-extrabold tracking-wide text-muted-foreground uppercase">{k.groups[g]}</h3>
              <dl className="m-0 grid gap-1.5">
                {k[g].map(([keys, text]) => (
                  <div key={keys} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border pb-1.5 last:border-0">
                    <dt className="flex flex-wrap gap-1">
                      {keys.split(', ').map((combo) => (
                        <kbd
                          key={combo}
                          className="rounded-(--radius-xs) border-(length:--stroke-thin) border-outline bg-surface-2 px-1.5 py-0.5 font-mono text-xs font-bold text-foreground shadow-(--shadow-press)"
                        >
                          {combo}
                        </kbd>
                      ))}
                    </dt>
                    <dd className="m-0 text-sm">{text}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}

/** The button that opens the dialog: an icon with a name for screen readers and a tooltip. */
export function ShortcutsButton({ t, onClick, className }: { t: ElectronicsText; onClick: () => void; className?: string }) {
  return (
    <Hint label={`${t.keys.open} (?)`}>
      <button
        type="button"
        onClick={onClick}
        aria-label={t.keys.open}
        aria-keyshortcuts="Shift+Slash"
        className={cn(
          'inline-flex size-9 cursor-pointer items-center justify-center rounded-(--radius-sm) text-foreground transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-(--focus)',
          className,
        )}
        data-testid="shortcuts-button"
      >
        <Keyboard className="size-4" aria-hidden="true" />
      </button>
    </Hint>
  )
}
