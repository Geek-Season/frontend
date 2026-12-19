import { Link, Navigate, useParams } from 'react-router-dom'

import { useAuth } from '../auth.jsx'
import Markdown from '../components/Markdown.jsx'
import TaskMedia from '../components/TaskMedia.jsx'
import { useExam } from '../queries.js'

// /exam/12 — результат пробника и разбор каждой задачи.
export default function ExamResultPage() {
  const { id } = useParams()
  const { user, checking } = useAuth()
  // Завершённый пробник не меняется — после первого открытия разбор показывается из кэша.
  // Сразу после «Завершить» результат уже в кэше: страница открывается без запроса.
  const examQuery = useExam(id)
  const exam = examQuery.data ?? null
  const error = examQuery.error?.message

  if (checking) return <p className="muted">Загрузка…</p>
  if (!user) return <Navigate to="/login" replace />
  if (error) return <p className="error">{error}</p>
  if (!exam) return <p className="muted">Загрузка…</p>
  if (!exam.finished_at) return <Navigate to="/exam" replace /> // ещё идёт

  const minutes = Math.max(1, Math.round((new Date(exam.finished_at) - new Date(exam.started_at)) / 60000))
  return (
    <section>
      <div className="ke-actions">
        <h1>Результаты</h1>
        <Link to="/analytics">Аналитика пробников →</Link>
        <Link to="/exam" className="btn">К пробникам →</Link>
      </div>
      <p className="muted">{exam.variant_title || 'Случайный вариант'} · {new Date(exam.started_at).toLocaleDateString('ru-RU')} · {minutes} мин</p>
      <div className="ke-actions panel">
        <div>Тестовый балл<strong className="ke-highlight">{exam.test_score_approximate ? '≈' : ''}{exam.test_score} / 100</strong></div>
        <div>Первичный балл<strong>{exam.primary_score} / {exam.max_score}</strong></div>
        <div>Дано ответов<strong>{exam.answered} / {exam.items.length}</strong></div>
      </div>
      <div className="ke-pair ke-results">
        {[exam.items.slice(0,18), exam.items.slice(18)].map((items,k) => items.length > 0 && <table key={k}>
          <thead><tr><th>№</th><th>Балл</th><th>Ваш ответ</th><th>Верный ответ</th></tr></thead>
          <tbody>{items.map(i => <tr key={i.position}>
            <td>{i.exam_number}</td><td style={{color:i.is_correct?'var(--ok)':i.answer?'var(--bad)':'var(--muted)'}}>{i.is_correct ? i.points : 0}</td>
            <td>{formatAnswer(i,i.answer)}</td><td>{formatAnswer(i,i.correct_answer)}</td>
          </tr>)}</tbody>
        </table>)}
      </div>

      {exam.calibrated_now && (
        <p className="notice">
          Это был входной пробник: по нему определён ваш первый ранг. Карточка ранга — <Link to="/profile">в профиле</Link>.
        </p>
      )}

      {exam.pts_delta != null && (
        <p className="notice">
          PTS за пробник:{' '}
          <span className={`pts ${exam.pts_delta >= 0 ? 'pts--up' : 'pts--down'}`}>
            {exam.pts_delta >= 0 ? '+' : '−'}{Math.abs(Math.round(exam.pts_delta))} PTS
          </span>
          {' '}— засчитаны задачи, которые вы встретили впервые.
        </p>
      )}

      {exam.test_score_approximate && (
        <p className="notice">
          Тестовый балл приблизительный: шкала Рособрнадзора рассчитана на полный вариант
          (29 первичных баллов), а в этом варианте задачи есть не по всем номерам — максимум {exam.max_score}.
        </p>
      )}

      <div className="panel">
        <h2 className="panel__title">Разбор</h2>
        {exam.items.map((i) => (
          <details key={i.position} className={`review ${i.is_correct ? 'review--ok' : 'review--bad'}`}>
            <summary>
              <span className="review__mark">{i.is_correct ? '✓' : '✗'}</span>
              <span className="review__number">№ {i.exam_number}</span>
              <span className="review__title muted">{i.title}</span>
              <span className="review__answers">
                <code>{i.answer ?? '—'}</code>
                {!i.is_correct && <> → <code>{i.correct_answer}</code></>}
              </span>
              <span className="review__points muted small">{i.is_correct ? i.points : 0}/{i.points}</span>
            </summary>
            <Markdown className="task__statement" text={i.statement} />
            <TaskMedia task={i} />
            {i.question && <div className="part__question"><span className="part__number">{i.exam_number}</span><Markdown text={i.question} /></div>}
            {i.explanation && <Markdown className="verdict__explanation" text={i.explanation} />}
            {trainingCode(i) != null && (
              <Link to={`/tasks/${trainingCode(i)}`} className="small">Задачи номера {trainingCode(i)} →</Link>
            )}
          </details>
        ))}
      </div>
    </section>
  )
}

// Части 19, 20, 21 живут на одной карточке «19-21».
function cardCode(item) {
  return item.question ? '19-21' : item.exam_number
}

// null означает архив; только отсутствие поля включает совместимость со старым API.
function trainingCode(item) {
  return item.task_number === undefined ? cardCode(item) : item.task_number
}

function formatAnswer(item, text) {
  if (!text) return '—'
  return ['25', '27'].includes(item.exam_number) ? text.match(/\S+(?:\s+\S+)?/g)?.join('\n') : text
}
