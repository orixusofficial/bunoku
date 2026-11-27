import { useRef, useState } from 'react'
import { levelDetails } from './levels.ts'

const pageSize = 24
const pageFor = (level: number) => Math.floor((level - 1) / pageSize)

export function LevelSelect({ unlocked, openLevel, loading, error }: {
  unlocked: number
  openLevel: (level: number) => void
  loading: number | null
  error: string
}) {
  const [page, setPage] = useState(() => pageFor(unlocked))
  const list = useRef<HTMLDivElement>(null)
  const first = page * pageSize + 1
  const count = Math.min(pageSize, Number.MAX_SAFE_INTEGER - first + 1)

  function showPage(nextPage: number) {
    setPage(nextPage)
    list.current?.scrollTo({ top: 0 })
  }

  return <main className="preview level-selection">
    <section className="level-card level-picker" aria-labelledby="level-picker-title">
      <h1 id="level-picker-title">Let’s Play!</h1>
      <button type="button" className="level-button" onClick={() => openLevel(unlocked)} disabled={loading !== null}>
        Current level · {unlocked}
      </button>
      <p className="level-picker-status" role="status">{loading !== null ? `Preparing Level ${loading}…` : error}</p>
      <div className="level-picker-list" ref={list} aria-label="Levels">
        {Array.from({ length: count }, (_, offset) => {
          const level = first + offset
          const { size, difficulty } = levelDetails(level)
          const status = level < unlocked ? 'Completed' : level === unlocked ? 'Unlocked' : 'Locked'
          return <button type="button" key={level} disabled={level > unlocked || loading !== null} data-status={status}
            aria-current={level === unlocked ? 'step' : undefined} onClick={() => openLevel(level)}>
            <strong>Level {level}</strong>
            <span>{size}×{size} · {difficulty}</span>
            <small>{status === 'Completed' ? '✓ Completed' : status}</small>
          </button>
        })}
      </div>
      <nav className="level-pages" aria-label="Level pages">
        <button type="button" className="level-button" disabled={page === 0} onClick={() => showPage(page - 1)}>Previous</button>
        <span aria-live="polite">{first}–{first + count - 1}</span>
        <button type="button" className="level-button" disabled={count < pageSize || first + count > Number.MAX_SAFE_INTEGER}
          onClick={() => showPage(page + 1)}>More</button>
      </nav>
    </section>
  </main>
}
