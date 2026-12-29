import { useEffect, useState } from 'react'

import { useInvalidate, useTaskById } from '../queries.js'
import TaskCard from './TaskCard.jsx'

export function ReviewProgress({ items = [], solved = new Set() }) {
  const done = items.filter(i => i.solved || solved.has(i.task_id)).length
  const archived = items.filter(i => !i.solved && !i.available).length
  if (!items.length) return <span className="exam-ok">✓ Без ошибок</span>
  return (
    <div className="exam-progress">
      <div className="ke-actions small">
        {done === items.length ? <span className="exam-ok">✓ Всё исправлено</span> : 'Решено повторно'}
        <b>{done} из {items.length}</b>
      </div>
      <div className="exam-track" aria-hidden="true">
        {items.map(i => <i key={i.position} className={i.solved || solved.has(i.task_id) ? 'done' : ''} />)}
      </div>
      {!!archived && <span className="muted small">В архиве — {archived}</span>}
    </div>
  )
}

// Состав занятия фиксируем при входе, чтобы после проверки не пропадал разбор.
function queue(items) {
  const tasks = new Map()
  for (const item of items) {
    if (item.solved || !item.available) continue
    if (!tasks.has(item.task_id)) tasks.set(item.task_id, { task_id: item.task_id, codes: [] })
    tasks.get(item.task_id).codes.push(item.code)
  }
  return [...tasks.values()]
}

export default function ReviewSession({ exam, items = exam.review, onExit }) {
  const [tasks] = useState(() => queue(items))
  const [index, setIndex] = useState(0)
  const [solved, setSolved] = useState(new Set())
  useEffect(() => { window.scrollTo(0, 0) }, [index])
  const current = tasks[index]
  const invalidate = useInvalidate()
  const query = useTaskById(current.task_id)
  const last = index === tasks.length - 1

  function checked(id, correct) {
    invalidate.singleTaskChecked()
    if (correct) setSolved(previous => new Set(previous).add(id))
  }

  return (
    <section>
      <button className="btn btn--ghost" onClick={onExit}>← {exam.items ? 'К разбору' : 'Мои пробники'}</button>
      <h1>Работа над ошибками · №{current.codes.join(', ')}</h1>
      <p className="muted">Пробник от {new Date(exam.started_at).toLocaleDateString('ru-RU')} · Исходный балл {exam.test_score_approximate && '≈'}{exam.test_score} / 100</p>
      <div className="panel"><ReviewProgress items={exam.review} solved={solved} /></div>
      {!!query.data?.parts?.length && <p>Для зачёта общей задачи решите все три части № 19–21.</p>}
      <p aria-live="polite">Задача {index + 1} из {tasks.length} · Решено {solved.size}</p>
      {query.isPending && <p>Загрузка задачи…</p>}
      {query.isError && <p role="alert">Задача недоступна. <button className="btn btn--ghost" onClick={() => query.refetch()}>Повторить</button></p>}
      {query.data && <TaskCard key={current.task_id} task={query.data} position={index + 1} onChecked={checked} />}
      <div className="ke-actions">
        <button className="btn btn--ghost" disabled={!index} onClick={() => setIndex(index - 1)}>Назад</button>
        <button className="btn" onClick={last ? onExit : () => setIndex(index + 1)}>
          {last ? 'Завершить' : 'Дальше →'}
        </button>
      </div>
    </section>
  )
}
