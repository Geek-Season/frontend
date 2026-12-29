import { useEffect, useState } from 'react'
import ReviewSession, { ReviewProgress } from '../components/ReviewSession.jsx'
import { Link, Navigate, useParams } from 'react-router-dom'

import { useAuth } from '../auth.jsx'
import Markdown from '../components/Markdown.jsx'
import TaskMedia from '../components/TaskMedia.jsx'
import { useExam } from '../queries.js'

// /exam/12 — результат пробника и разбор каждой задачи.
export default function ExamResultPage() {
  const { id } = useParams()
  const { user, checking } = useAuth()
  const examQuery = useExam(id)
  const exam = examQuery.data ?? null
  const error = examQuery.error?.message

  if (checking) return <p className="muted">Загрузка…</p>
  if (!user) return <Navigate to="/login" replace />
  if (error) return <p className="error">{error}</p>
  if (!exam) return <p className="muted">Загрузка…</p>
  if (!exam.finished_at) return <Navigate to="/exam" replace /> // ещё идёт

  return <Result key={id} exam={exam} />
}

function Result({ exam }) {
  const [session, setSession] = useState(null)
  const [filter, setFilter] = useState(() => exam.items.some(i => !i.is_correct && i.answer) ? 'Ошибки' : 'Все')
  useEffect(() => { window.scrollTo(0, 0) }, [session])
  if (session) return <ReviewSession exam={exam} items={session} onExit={() => setSession(null)} />

  const groups = {
    Все: exam.items,
    Ошибки: exam.items.filter(i => !i.is_correct && i.answer),
    Пропуски: exam.items.filter(i => !i.is_correct && !i.answer),
    Верные: exam.items.filter(i => i.is_correct),
  }
  const points = items => items.reduce((sum, i) => sum + i.points, 0)
  const wrong = points(groups.Ошибки)
  const skipped = points(groups.Пропуски)
  const minutes = Math.max(1, Math.round((new Date(exam.finished_at) - new Date(exam.started_at)) / 60000))
  return (
    <section>
      <div className="ke-actions">
        <h1>Результаты пробника</h1>
        <Link to="/exam" className="btn">К пробникам →</Link>
      </div>
      <p className="muted exam-caption">{exam.variant_title || 'Случайный вариант'} · {new Date(exam.started_at).toLocaleDateString('ru-RU')} · {minutes} мин</p>
      <div className="panel">
        <div className="exam-metrics">
          <div>Тестовый балл<strong className="ke-highlight">{exam.test_score_approximate ? '≈' : ''}{exam.test_score} / 100</strong></div>
          <div>Первичный балл<strong>{exam.primary_score} / {exam.max_score}</strong></div>
          <div>Дано ответов<strong>{exam.answered} / {exam.items.length}</strong></div>
        </div>
        <div className="exam-track exam-loss" aria-hidden="true">
          {!!exam.primary_score && <i className="done" style={{ flex: exam.primary_score }} />}
          {!!wrong && <i style={{ flex: wrong, background: 'var(--bad)' }} />}
          {!!skipped && <i style={{ flex: skipped, background: 'var(--muted)' }} />}
        </div>
        <div className="ke-actions small">
          <span className="exam-ok">✓ Набрано {exam.primary_score}</span>
          <span className="error">Ошибки {wrong ? `−${wrong}` : 0}</span>
          <span className="muted">Пропуски {skipped ? `−${skipped}` : 0}</span>
        </div>
      </div>
      {exam.review?.length > 0 && (
        <div className="panel">
          <h2 className="panel__title">Работа над ошибками</h2>
          <ReviewProgress items={exam.review} />
          {[false, true].map(skip => {
            const items = exam.review.filter(i => i.skipped === skip)
            if (!items.length) return null
            return (
              <div className="ke-actions exam-group" key={String(skip)}>
                <div>
                  <b className={skip ? 'muted' : 'error'}>{skip ? 'Пропуски' : 'Ошибки'}</b>
                  {items.map(i => <span key={i.position} className={i.solved ? 'exam-ok' : ''}>
                    {i.solved && '✓ '}№{i.code}{!i.available && ' (архив)'}
                  </span>)}
                </div>
                {items.some(i => !i.solved && i.available) &&
                  <button className={skip ? 'btn btn--ghost' : 'btn'} onClick={() => setSession(items)}>
                    {skip ? 'Решить пропущенные' : 'Исправить ошибки →'}
                  </button>}
              </div>
            )
          })}
        </div>
      )}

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
        <h2 className="panel__title">Разбор заданий</h2>
        <div className="exam-filters">
          {Object.entries(groups).map(([name, items]) => (
            <button key={name} className="btn btn--ghost" disabled={!items.length}
              aria-pressed={filter === name} onClick={() => setFilter(name)}>
              {name} · {items.length}
            </button>
          ))}
        </div>
        {groups[filter].map((i) => (
          <details key={i.position} className={`review ${i.is_correct ? 'review--ok' : i.answer ? 'review--bad' : 'muted'}`}>
            <summary>
              <span className="review__mark">{i.is_correct ? '✓' : i.answer ? '✗' : '–'}</span>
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
            {exam.review?.some(r => r.position === i.position && r.available && !r.solved) && (
              <p><button className="btn btn--ghost" onClick={() => setSession(exam.review.filter(r => r.position === i.position))}>
                Решить ещё раз →
              </button></p>
            )}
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
