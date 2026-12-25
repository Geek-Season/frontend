import { useState } from 'react'

import { useInvalidate, useTaskById } from '../queries.js'
import TaskCard from './TaskCard.jsx'

export default function ReviewSession({ tasks, onExit }) {
  const [index, setIndex] = useState(0)
  const [solved, setSolved] = useState(new Set())
  const current = tasks[index]
  const invalidate = useInvalidate()
  const query = useTaskById(current.task_id)
  const last = index === tasks.length - 1

  function checked(id, correct) {
    invalidate.singleTaskChecked()
    if (correct) setSolved(previous => new Set(previous).add(id))
  }

  return (
    <section className="analytics">
      <button className="btn btn--ghost" onClick={onExit}>← К аналитике</button>
      <h1>Тренировка · №{current.codes.join(', ')}</h1>
      <p aria-live="polite">Задача {index + 1} из {tasks.length} · Решено {solved.size}</p>
      {query.isPending && <p>Загрузка задачи…</p>}
      {query.isError && <p role="alert">Задача недоступна. <button className="btn btn--ghost" onClick={() => query.refetch()}>Повторить</button></p>}
      {query.data && <TaskCard key={current.task_id} task={query.data} position={index + 1} onChecked={checked} />}
      <div className="an-row">
        <button className="btn btn--ghost" disabled={!index} onClick={() => setIndex(index - 1)}>Назад</button>
        <button className="btn" onClick={last ? onExit : () => setIndex(index + 1)}>
          {last ? 'Завершить' : 'Дальше →'}
        </button>
      </div>
    </section>
  )
}
