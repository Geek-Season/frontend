import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'

import { useAuth } from '../auth.jsx'
import { useExamAnalytics } from '../queries.js'
import ReviewSession from '../components/ReviewSession.jsx'
import './analytics.css'

const dateLabel = new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit' })

export default function AnalyticsPage() {
  const { checking, user } = useAuth()
  if (checking) return <p className="muted">Загрузка…</p>
  if (!user) return <Navigate to="/login" replace />
  return <Dashboard key={user.id} />
}

function Dashboard() {
  const [count, setCount] = useState(5)
  const [mode, setMode] = useState('mistakes')
  const [session, setSession] = useState(null)
  const query = useExamAnalytics(count, mode)
  const report = query.data

  // Фиксируем состав занятия. После верного ответа сервер обновляет очередь,
  // но текущая карточка остаётся на экране вместе с результатом и разбором.
  if (session) {
    return <ReviewSession tasks={session} onExit={() => setSession(null)} />
  }

  return (
    <section className="analytics">
      <Link to="/profile">← Профиль</Link>
      <div className="an-row">
        <h1>Аналитика пробников</h1>
        <select aria-label="Количество пробников" value={count} onChange={e => setCount(Number(e.target.value))}>
          <option value="1">Последний пробник</option>
          <option value="5">Последние 5</option>
          <option value="10">Последние 10</option>
          <option value="20">Последние 20</option>
        </select>
      </div>
      {query.isError && <p role="alert">Не удалось обновить отчёт. <button className="btn btn--ghost" onClick={() => query.refetch()}>Повторить</button></p>}
      {query.isPending && <p role="status">Загружаем результаты…</p>}
      {report?.exams === 0 && <p className="panel">Здесь появятся результаты после первого завершённого пробника. <Link to="/exam">К пробникам →</Link></p>}
      {report?.exams > 0 && (
        <>
          <Summary report={report} />
          <section className="panel">
            <div className="an-row">
              <h2 className="panel__title">Тренировка</h2>
              <div className="an-modes">
                <button aria-pressed={mode === 'mistakes'} onClick={() => setMode('mistakes')}>Ошибки</button>
                <button aria-pressed={mode === 'skips'} onClick={() => setMode('skips')}>Пропуски</button>
              </div>
            </div>
            {report.review.length ? (
              <Plan key={mode + count} tasks={report.review} start={setSession} />
            ) : <p className="muted">Для этого режима нет доступных задач. Попробуй другой режим или период.</p>}
          </section>
          <Breakdown numbers={report.numbers} />
        </>
      )}
    </section>
  )
}

function Summary({ report }) {
  const earned = report.history.reduce((sum, exam) => sum + exam.earned, 0)
  const skipped = report.numbers.reduce((sum, n) => sum + n.lost_skipped, 0)
  return (
    <section className="panel">
      <div className="an-kpis">
        <div>Набрано<strong>{earned} / {earned + report.lost}</strong></div>
        <div>Потери на ошибках<strong>{report.lost - skipped}</strong></div>
        <div>Потери на пропусках<strong>{skipped}</strong></div>
      </div>
      <p className="muted small">Первичные баллы за завершённые пробники ({report.exams}). Нажми на столбец, чтобы открыть разбор.</p>
      <div className="an-chart">
        {report.history.map(exam => (
          <Link key={exam.exam_id} to={`/exam/${exam.exam_id}`}>
            <b>{exam.earned}/{exam.maximum}</b>
            <span><i style={{ height: `${100 * exam.earned / (exam.maximum || 1)}%` }} /></span>
            {dateLabel.format(new Date(exam.finished_at))}
          </Link>
        ))}
      </div>
    </section>
  )
}

function Plan({ tasks, start }) {
  const [size, setSize] = useState(5)
  const session = tasks.slice(0, size)
  return (
    <>
      <p>Начни с №{session[0].codes.join(', ')}. Сначала идут номера, на которых потеряно больше баллов в выбранном режиме.</p>
      <div className="an-row">
        <label>Задач за занятие{' '}
          <select value={size} onChange={e => setSize(Number(e.target.value))}>
            {[3, 5, 10].map(n => <option key={n}>{n}</option>)}
          </select>
        </label>
        <button className="btn" onClick={() => start(session)}>Начать · {session.length}</button>
      </div>
      <p className="muted small">В подборке до 20 задач. Занятий для текущей подборки — {Math.ceil(tasks.length / size)}. Решённые задачи уйдут из очереди.</p>
    </>
  )
}

function Breakdown({ numbers }) {
  const [onlyLosses, setOnlyLosses] = useState(false)
  const rows = numbers.filter(n => !onlyLosses || n.lost)
  return (
    <section className="panel">
      <div className="an-row">
        <h2 className="panel__title">По номерам ЕГЭ</h2>
        <label><input type="checkbox" checked={onlyLosses} onChange={e => setOnlyLosses(e.target.checked)} /> Только с потерями</label>
      </div>
      <div className="an-scroll">
        <table>
          <thead><tr><th>№</th><th>Верно</th><th>Ошибки</th><th>Пропуски</th><th>Потеряно баллов</th></tr></thead>
          <tbody>
            {rows.map(n => (
              <tr key={n.code}>
                <th scope="row">{n.code}</th><td>{n.correct}</td><td>{n.wrong}</td><td>{n.skipped}</td>
                <td><b>{n.lost}</b></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && <p>Все задания выполнены верно.</p>}
    </section>
  )
}
