import { useState } from 'react'
import { Link } from 'react-router-dom'

import { ReviewProgress } from './ReviewSession.jsx'

export default function ExamHistory({ history, onStart }) {
  const [expanded, setExpanded] = useState(false)
  if (!history.length) return null
  const scores = history.map(h => h.test_score)
  const delta = scores[0] - (scores[1] ?? scores[0])
  const best = history.reduce((a, b) => a.test_score >= b.test_score ? a : b)
  const approximate = history.some(h => h.test_score_approximate)
  const visible = expanded ? history : history.slice(0, 3)

  return (
    <section>
      <h2 className="panel__title">Мои пробники</h2>
      <div className="panel">
        <div className="exam-metrics">
          <div>Последний<strong className="ke-highlight">{history[0].test_score_approximate && '≈'}{scores[0]}
            {!!delta && <small className={delta > 0 ? 'exam-ok' : 'error'}> {delta > 0 ? '↑' : '↓'} {Math.abs(delta)}</small>}
          </strong></div>
          <div>Средний<strong>{approximate && '≈'}{Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)}</strong></div>
          <div>Лучший<strong>{best.test_score_approximate && '≈'}{best.test_score}</strong></div>
        </div>
        {history.length > 1 && <HistoryChart history={history} />}
        <p className="muted small">Пробников в сводке — {history.length}.{history.length > 10 && ' На графике последние 10.'}
          {approximate && ' ≈ Вариант неполный, балл приблизительный.'}</p>
      </div>
      <h2 className="panel__title">История пробников</h2>
      {visible.map((h, index) => (
        <article className="panel exam-entry" key={h.id}>
          <div>
            <div className="muted small">{formatDateTime(h.started_at)} · {h.variant_title || 'Случайный вариант'}</div>
            <b className="exam-score">{h.test_score_approximate && '≈'}{h.test_score}</b>
            <span className="muted small"> / 100 · {h.primary_score}/{h.max_score} перв.</span>
          </div>
          {h.review && <ReviewProgress items={h.review} />}
          <div className="ke-actions">
            {h.review?.some(i => !i.solved && i.available) && (
              <button className={index ? 'btn btn--ghost' : 'btn'} onClick={() => onStart(h)}>
                {h.review.some(i => i.solved) ? 'Продолжить' : 'Начать тренировку'}
              </button>
            )}
            <Link to={`/exam/${h.id}/`} className="exam-link">Разбор →</Link>
          </div>
        </article>
      ))}
      {history.length > 3 && <button className="btn btn--ghost" onClick={() => setExpanded(!expanded)}>
        {expanded ? 'Свернуть ↑' : `Показать ещё · ${history.length - 3} ↓`}
      </button>}
    </section>
  )
}

function HistoryChart({ history }) {
  const points = history.slice(0, 10).reverse().map((h,i,a) => ({
    x: 25 + i * 550 / (a.length - 1), y: 112 - h.test_score * 0.88, score: h.test_score, id: h.id,
  }))
  return <svg className="ke-chart" viewBox="0 0 600 125" role="group" aria-label="Последние пробники от старых к новым">
    <path d="M25 35H575M25 75H575M25 112H575" stroke="var(--border)"/>
    <polyline points={points.map(p => p.x+','+p.y).join(' ')} fill="none" stroke="var(--lime)" strokeWidth="2"/>
    {points.map(p => <Link key={p.id} to={`/exam/${p.id}/`} aria-label={`Разбор пробника №${p.id}, баллы — ${p.score}`} fill="var(--lime)">
      <circle cx={p.x} cy={p.y-5} r="17" fill="transparent" /><circle cx={p.x} cy={p.y} r="4"/>
      <text x={p.x} y={p.y-9} textAnchor="middle">{p.score}</text></Link>)}
  </svg>
}

function formatDateTime(iso) {
  return new Date(iso).toLocaleString('ru-RU', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  })
}
