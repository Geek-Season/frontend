import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import { useAuth } from '../auth.jsx'
import TaskCard from '../components/TaskCard.jsx'
import { useInvalidate, useNumbers, usePrefetchNumberTasks, useTaskById } from '../queries.js'

const PREFETCH_DELAY_MS = 150

function parseTaskId(query) {
  const match = /^(id\s*)?(\d+)$/.exec(query)
  if (!match) return null
  const id = Number(match[2])
  if (!match[1] && id >= 1 && id <= 27) return null
  return id
}

function TaskResult({ id }) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 300)
    return () => clearTimeout(timer)
  }, [])
  const valid = id > 0 && id <= 2147483647
  const query = useTaskById(ready && valid ? id : null)
  const invalidate = useInvalidate()

  if (!valid) return <p className="muted">Укажите корректный ID задачи.</p>
  if (query.isPending) return <p role="status" className="muted">Ищем задачу…</p>
  if (query.error?.status === 404) return <p role="status" className="muted">Задача с ID {id} не найдена.</p>
  if (query.isError && !query.data) {
    return <p role="alert">Не удалось загрузить задачу. <button className="btn btn--ghost" onClick={() => query.refetch()}>Повторить</button></p>
  }
  return <TaskCard task={query.data} onChecked={invalidate.singleTaskChecked} />
}

// Страница «Задания»: сетка карточек с номерами ЕГЭ.
export default function NumbersPage() {
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const taskId = parseTaskId(q)
  return (
    <section>
      <div className="page-head">
        <h1>Задания ЕГЭ по информатике</h1>
        <p className="muted">Введите ID задачи, например 5496. Для ID от 1 до 27 добавьте «id», например «id 16».</p>
      </div>

      <input
        className="search"
        type="search"
        aria-label="Номер ЕГЭ, тема или ID задачи"
        placeholder="Номер ЕГЭ, тема или ID задачи"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {taskId !== null ? <TaskResult key={taskId} id={taskId} /> : <NumberResults q={q} />}
    </section>
  )
}

function NumberResults({ q }) {
  const { user } = useAuth()
  // Из кэша: при возврате на страницу карточки появляются сразу, без «Загрузка…».
  // Вошёл или вышел ученик — другой ключ кэша (у вошедшего в ответе есть solved).
  const { data: numbers = [], isPending: loading, error: queryError } = useNumbers()
  const error = queryError?.message
  // Курсор задержался на карточке — задачи номера начинают грузиться заранее.
  // Пролёт курсора над сеткой (меньше PREFETCH_DELAY_MS на карточке) ничего не грузит.
  const prefetch = usePrefetchNumberTasks()
  const hoverTimer = useRef(null)
  const startPrefetch = (code) => {
    clearTimeout(hoverTimer.current)
    hoverTimer.current = setTimeout(() => prefetch(code), PREFETCH_DELAY_MS)
  }
  const cancelPrefetch = () => clearTimeout(hoverTimer.current)
  useEffect(() => cancelPrefetch, [])

  const visible = numbers.filter(
    (n) => !q || n.code.includes(q) || n.title.toLowerCase().includes(q),
  )

  return (
    <>
      {loading && <p className="muted">Загрузка…</p>}
      {error && numbers.length === 0 && <p className="error">Не удалось загрузить номера: {error}</p>}
      {!loading && !error && visible.length === 0 && (
        <p className="muted">Ничего не найдено.</p>
      )}

      <div className="numbers-grid">
        {visible.map((n) => (
          <Link
            key={n.code}
            to={`/tasks/${n.code}`}
            className="number-card"
            onMouseEnter={() => startPrefetch(n.code)}
            onMouseLeave={cancelPrefetch}
            onFocus={() => startPrefetch(n.code)}
            onBlur={cancelPrefetch}
            onTouchStart={() => prefetch(n.code)} // касание — уже почти нажатие: грузим сразу
          >
            <span className="number-card__code">{n.code}</span>
            <span className="number-card__title">{n.title}</span>
            <span className="progress" title={user ? `Решено ${n.solved} из ${n.tasks_count}` : undefined}>
              <span style={{ width: `${percent(n.solved, n.tasks_count)}%` }} />
            </span>
          </Link>
        ))}
      </div>
    </>
  )
}

function percent(part, total) {
  return total ? Math.round((part / total) * 100) : 0
}
