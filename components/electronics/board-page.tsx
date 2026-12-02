'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, FlaskConical } from 'lucide-react'

import { BoardCompare } from '@/components/electronics/board-compare'
import { BoardExplorer } from '@/components/electronics/board-explorer'
import { LessonProgress, LessonRail } from '@/components/electronics/lesson-rail'
import { BackToTop, NumberedSection, SectionNav, SkipLink } from '@/components/electronics/page-sections'
import type { Board3DId } from '@/components/electronics/three/boards'
import { buttonVariants } from '@/components/ui/button'
import { MISSION_IDS } from '@/lib/electronics/missions'
import { loadProgress } from '@/lib/electronics/progress'
import type { Locale } from '@/lib/i18n/config'
import type { ElectronicsText } from '@/lib/i18n/electronics'

/**
 * A board's page, cut into numbered sections with a sticky row of anchors:
 * 01 the 3D stage, 02 parts / pinout / specifications, 03 the quiz and the
 * assembly game, 04 the lessons (lab missions) with progress, 05 the boards compared.
 */
export function BoardPage({ lang, t, board }: { lang: Locale; t: ElectronicsText; board: Board3DId }) {
  const s = t.page.sections
  const [done, setDone] = useState<Set<string>>(new Set())
  useEffect(() => setDone(new Set(loadProgress().done.filter((id) => (MISSION_IDS as readonly string[]).includes(id)))), [])
  const sections = [
    { id: 'board', label: s.stage },
    { id: 'inside', label: s.parts },
    { id: 'practice', label: s.practice },
    { id: 'lessons', label: s.lessons },
    { id: 'compare', label: s.compare },
  ]

  return (
    // The anchor row is a direct child of the page column, so it stays stuck for the whole page.
    <div className="container grid gap-8 pt-3 pb-10 md:pb-14">
      <SkipLink href="#lessons">{t.page.skip}</SkipLink>
      <Link
        href={`/${lang}/electronics`}
        className="-mb-6 inline-flex w-fit items-center gap-1.5 text-sm font-bold text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t.lab.backToHub}
      </Link>
      <SectionNav sections={sections} label={t.page.nav} />

      <div className="-mt-3 grid gap-5">
        <BoardExplorer board={board} t={t} lang={lang} />
        <p className="m-0 max-w-3xl text-sm text-muted-foreground">{board === 'uno' ? t.uno.lead : t.esp32.lead}</p>
      </div>

      <NumberedSection id="lessons" n={4} title={s.lessons} lead={t.page.leads.lessons}>
        <div className="card grid gap-4 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="m-0 text-lg">{t.lessons.title}</h3>
            <LessonProgress t={t} done={done.size} />
          </div>
          {board === 'esp32' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-(--radius-md) bg-surface-2 p-3 text-sm">
              <p className="m-0 max-w-2xl">{t.page.lessonsEsp32}</p>
              <Link href={`/${lang}/electronics/lab?board=esp32`} className={buttonVariants({ size: 'sm' })}>
                <FlaskConical aria-hidden="true" />
                {t.page.freeEsp32}
              </Link>
            </div>
          )}
          <LessonRail t={t} lang={lang} done={done} wrap />
        </div>
      </NumberedSection>

      <NumberedSection id="compare" n={5} title={s.compare} lead={t.page.leads.compare}>
        <BoardCompare t={t} lang={lang} current={board} />
      </NumberedSection>

      <BackToTop label={t.page.top} />
    </div>
  )
}
