import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'

import { Answer, Downloads, rowCount, Zoom } from '../components/ExamControls.jsx'
import PythonEditor from '../components/PythonEditor.jsx'
import './exam.css'
import { finishExam, getMe, saveExamAnswer, startExam } from '../api.js'
import { displayName, useAuth } from '../auth.jsx'
import Markdown from '../components/Markdown.jsx'
import { announceRankUp } from '../components/RankUp.jsx'
import TaskMedia from '../components/TaskMedia.jsx'
import { useCurrentExam, useExamHistory, useExamVariants, useInvalidate } from '../queries.js'

// /exam — пробник: экран старта или идущий пробник.
// Время считает сервер; страница только показывает отсчёт. Перезагрузка
// ничего не сбрасывает: /exam/current вернёт тот же пробник с ответами.
export default function ExamPage() {
  const { user, checking } = useAuth()
  // Идущий пробник всегда берётся с сервера (в кэше не хранится): ответы и время меняются.
  const current = useCurrentExam()
  const [started, setStarted] = useState(null) // пробник, только что начатый кнопкой
  const exam = started ?? current.data // undefined — грузим, null — пробника нет

  if (checking) return <p className="muted">Загрузка…</p>
  if (!user) return <Navigate to="/login" replace />
  if (current.error && !started) return <p className="error">{current.error.message}</p>
  if (exam === undefined) return <p className="muted">Загрузка…</p>
  if (exam === null) return <ExamStart onStarted={setStarted} />
  return <ExamRun exam={exam} />
}

// ---------- Старт ----------

function ExamStart({ onStarted }) {
  const { user } = useAuth()
  const entrance = !user.rank // ранга ещё нет — этот пробник входной: по нему определится первый ранг
  const history = useExamHistory().data ?? [] // из кэша; обновляется после каждого завершённого пробника
  const catalog = useExamVariants()
  const [choice, setChoice] = useState(null)
  const minutes = catalog.data?.duration_minutes ?? 235
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState(null)

  async function begin() {
    setStarting(true)
    setError(null)
    try {
      onStarted(await startExam(choice))
    } catch (e) {
      setError(e.message)
      setStarting(false)
    }
  }

  if (choice !== null) return <section className="ke-prep">
    <h1>Подготовка</h1>
    <div className="panel">
      <strong className="ke-highlight">{choice || 'Случайный вариант'}</strong>
      <p>{displayName(user)} · {Math.floor(minutes / 60)} ч {minutes % 60} мин</p>
      <p>Таймер идёт без пауз. Если закрыть вкладку, можно вернуться и продолжить до окончания времени.</p>
      <p>Засчитываются только ответы, сохранённые кнопкой. Их можно менять до конца экзамена. Когда время истечёт, работа завершится автоматически.</p>
      <p>{entrance ? 'По результату первого пробника определится ваш ранг.' : 'Результат повлияет на рейтинг PTS.'}</p>
      {error && <p className="error">{error}</p>}
      <div className="ke-actions">
        <button className="btn btn--ghost" disabled={starting} onClick={() => {setChoice(null); setError(null); catalog.refetch()}}>Назад</button>
        <button className="btn" disabled={starting} onClick={begin}>{starting ? 'Собираем вариант…' : 'Начать экзамен →'}</button>
      </div>
    </div>
  </section>
  return (
    <section>
      <h1>{entrance ? 'Входной пробник' : 'Пробный экзамен'}</h1>
      <p className="muted">Информатика · до 27 заданий · {Math.floor(minutes/60)} ч {minutes%60} мин</p>
      <div className="ke-pair">
        <div className="panel">
          <h2 className="panel__title">Случайный вариант</h2>
          <p>По одной задаче на каждый доступный номер из банка GeekSeason.</p>
          <button className="btn" onClick={() => setChoice('')}>Собрать вариант →</button>
        </div>
        <div className="panel">
          <h2 className="panel__title">Готовые варианты</h2>
          <div className="ke-actions">
            {catalog.isLoading && 'Загрузка…'}
            {catalog.error && <button className="btn btn--ghost" onClick={() => catalog.refetch()}>Повторить загрузку</button>}
            {catalog.data?.variants.length === 0 && <span className="muted">В банке пока нет полных вариантов из одного источника.</span>}
            {catalog.data?.variants.map(title => <button key={title} className="btn btn--ghost" onClick={() => setChoice(title)}>{title} →</button>)}
          </div>
        </div>
      </div>
      {history.length > 0 && (
        <div className="panel">
          <h2 className="panel__title">Мои пробники</h2>
          {history.length > 1 && <HistoryChart history={history}/>}
          <ul className="recent">
            {history.map((h) => (
              <li key={h.id} className="recent__row exam-history__row">
                <span className="exam-history__score">
                  {h.test_score_approximate ? '≈' : ''}{h.test_score}
                  <span className="muted small"> тест. · {h.primary_score}/{h.max_score} перв.</span>
                </span>
                <span className="muted small">{h.variant_title ?? 'Случайный вариант'} · {formatDateTime(h.started_at)}</span>
                <Link to={`/exam/${h.id}`} className="recent__task">Разбор →</Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

function HistoryChart({history}) {
  const points = history.slice(0, 10).reverse().map((h,i,a) => ({
    x: 25 + i * 550 / (a.length - 1), y: 112 - h.test_score * 0.88, score: h.test_score, id: h.id,
  }))
  return <svg className="ke-chart" viewBox="0 0 600 125" role="img" aria-label="Последние пробники от старых к новым">
    <path d="M25 35H575M25 75H575M25 112H575" stroke="var(--border)"/>
    <polyline points={points.map(p => p.x+','+p.y).join(' ')} fill="none" stroke="var(--lime)" strokeWidth="2"/>
    {points.map(p => <g key={p.id} fill="var(--lime)"><circle cx={p.x} cy={p.y} r="4"/>
      <text x={p.x} y={p.y-9} textAnchor="middle">{p.score}</text></g>)}
  </svg>
}

// ---------- Идущий пробник ----------

function ExamRun({ exam }) {
  const navigate = useNavigate()
  const invalidate = useInvalidate()
  const { updateUser } = useAuth()
  const refreshUser = () => getMe().then(updateUser).catch(() => {})
  const [answers, setAnswers] = useState(() =>
    Object.fromEntries(exam.items.map((i) => [i.position, i.answer ?? ''])),
  )
  const [index, setIndex] = useState(-1)
  const [drafts, setDrafts] = useState({})
  const [zoom, setZoom] = useState(100)
  const [python, setPython] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [finishing, setFinishing] = useState(false)
  const finished = useRef(false)

  // Разница между часами сервера и компьютера — чтобы отсчёт не врал,
  // даже если часы на компьютере сбиты.
  const [offset] = useState(() => new Date(exam.server_now).getTime() - Date.now())
  const deadline = new Date(exam.deadline_at).getTime()
  const [left, setLeft] = useState(() => deadline - (Date.now() + offset))

  async function finish() {
    if (finished.current) return
    finished.current = true
    setFinishing(true)

    let result = null
    try {
      result = await finishExam(exam.id)
    } catch (e) {
      finished.current = false
      setFinishing(false)
      setError(e.message)
      return
    }
    // Результат кладём в кэш — страница разбора откроется без запроса; профиль, рейтинг,
    // историю и прогресс по номерам помечаем устаревшими.
    invalidate.examFinished(exam.id, result)
    if (result?.rank_up) {
      announceRankUp(result.rank_up, { first: result.calibrated_now })
      if (result.calibrated_now) refreshUser() // ранг появился — /auth/me теперь с рангом
    }
    navigate(`/exam/${exam.id}`, { replace: true })
  }

  // Таймер создаётся один раз на пробник, а finish — новая на каждом рендере:
  // через ref таймер всегда вызывает актуальную версию, а не ту, что была при его создании.
  const finishRef = useRef(finish)
  useEffect(() => {
    finishRef.current = finish
  })

  // Отсчёт: раз в секунду. Время вышло — завершаем.
  useEffect(() => {
    const tick = setInterval(() => {
      const ms = deadline - (Date.now() + offset)
      setLeft(ms)
      if (ms <= 0) {
        clearInterval(tick)
        finishRef.current()
      }
    }, 1000)
    return () => clearInterval(tick)
  }, [deadline, offset])

  const item = exam.items[index]
  const pos = item?.position
  const rows = item && rowCount(item)
  const saved = answers[pos] || ''
  const parts = saved.split(/\s+/)
  const cells = drafts[pos] ?? (rows ? Array.from({length: rows*2}, (_, i) => parts[i] || '') : [saved])
  const answered = Object.values(answers).filter(Boolean).length
  const nav = useRef(null)
  useEffect(() => {
    const scrollToActive = () => nav.current?.querySelector('[aria-current]')?.scrollIntoView({block: 'nearest'})
    const observer = new ResizeObserver(scrollToActive)
    observer.observe(nav.current)
    scrollToActive()
    return () => observer.disconnect()
  }, [index])

  async function save(value) {
    setSaving(true)
    setError('')
    try {
      const updated = await saveExamAnswer(exam.id, pos, value)
      setAnswers(prev => ({...prev, [pos]: updated.answer || ''}))
      setDrafts(prev => ({...prev, [pos]: undefined}))
    } catch (e) {
      if (e.status === 409) return finish()
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  function go(next) {
    if (saving || finishing) return
    setError('')
    setIndex(next)
  }

  const form = item && <Answer item={item} cells={cells} saved={saved} save={save}
    change={value => { setError(''); setDrafts(prev => ({...prev, [pos]: value})) }}
    busy={saving || finishing || left <= 0} />
  const scroll = direction => nav.current.scrollBy({top: direction * nav.current.clientHeight * 0.8})
  return <section className="ke">
    <div className="ke-head">
      <Link to="/" className="logo">Geek<span>Season</span></Link>
      <span className="muted">{exam.variant_title || 'КИМ № ' + exam.id} · БР № {String(exam.id).padStart(13, '0')}</span>
      <strong className="ke-time">{formatLeft(left)}</strong>
      {item && <button className="btn btn--ghost" onClick={() => setPython(!python)} aria-expanded={python}>&lt;/&gt; Python</button>}
      <button className="btn btn--ghost" disabled={saving || finishing} onClick={finish}>{finishing ? 'Проверяем…' : left <= 0 ? 'Показать результат' : 'Завершить досрочно'}</button>
      <button aria-label="Инструкция" onClick={() => go(-1)}>?</button>
      <Link aria-label="Свернуть" to="/">−</Link><Link aria-label="Закрыть" to="/">×</Link>
    </div>
    {error && <div role="alert" className="error">{error}</div>}
    <div className="ke-body">
      <aside>
        <small>Ответы</small><strong>{answered}/{exam.items.length}</strong>
        <button aria-label="Выше" onClick={() => scroll(-1)}>↑</button>
        <nav ref={nav} aria-label="Задания варианта">
          <button aria-current={!item || undefined} onClick={() => go(-1)}>ⓘ</button>
          {exam.items.map((q,i) => <button key={q.position} aria-current={index === i || undefined}
            aria-label={'Задание ' + q.exam_number + (answers[q.position] ? ', ответ сохранён' : '')}
            className={answers[q.position] ? 'ke-done' : ''} onClick={() => go(i)}>{q.exam_number}</button>)}
        </nav>
        <button aria-label="Ниже" onClick={() => scroll(1)}>↓</button>
      </aside>
      <div className="ke-main">
        <div className="ke-paper">
          <div className="ke-side">
            <Zoom change={step => setZoom(v => Math.max(70, Math.min(200, v + step*10)))}/>
            <button className="ke-arrow" disabled={!item} aria-label="Назад" onClick={() => go(index-1)}>←</button>
          </div>
          <article key={index} style={{fontSize: zoom+'%'}}>
            {item ? <>
              <h2>Задание {item.exam_number} <small>№{item.task_id}</small></h2>
              <Markdown className="task__statement" text={item.statement}/>
              <TaskMedia task={{...item, attachments: []}}/>
              {item.question && <Markdown text={item.question}/>}
            </> : <>
              <h2>Общие указания</h2>
              <p>В работе {exam.items.length} заданий. Выбирайте номер слева или переходите между заданиями стрелками.</p>
              <p>Нажмите «Сохранить ответ», чтобы ответ попал в работу. Изменения без сохранения останутся в этой вкладке до перезагрузки. Чтобы удалить ответ, очистите поле и сохраните его снова.</p>
              <p>Файлы доступны под условием задания и в редакторе Python. В таблицу можно вставить сразу несколько строк чисел.</p>
              <h3>Условные обозначения</h3>
              <p>Логические операции в порядке убывания приоритета</p>
              <ol><li>¬A — отрицание</li><li>A ∧ B — конъюнкция (И)</li><li>A ∨ B — дизъюнкция (ИЛИ)</li><li>A → B — импликация</li><li>A ≡ B — равносильность</li></ol>
              <p>1 означает истину, 0 — ложь. В одном Кбайте 1024 байта, в одном Мбайте 1024 Кбайта.</p>
            </>}
          </article>
          {!!rows && form}
          <button className="ke-arrow" disabled={index === exam.items.length-1} aria-label="Вперёд" onClick={() => go(index+1)}>→</button>
        </div>
        <PythonEditor item={item} visible={!!item && python} close={() => setPython(false)}/>
        <footer>{item && <Downloads files={item.attachments}/>}{!rows && form}
          {!item && <button className="btn" onClick={() => go(0)}>К заданиям →</button>}
        </footer>
      </div>
    </div>
  </section>
}

function formatLeft(ms) {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0')
  const s = String(total % 60).padStart(2, '0')
  return `${String(h).padStart(2, '0')}:${m}:${s}`
}

export function formatDateTime(iso) {
  return new Date(iso).toLocaleString('ru-RU', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  })
}
