import { fileUrl, MAX_ANSWER_LENGTH } from '../api.js'

export function Zoom({ change }) {
  return <div className="ke-zoom">{[1, -1].map(step =>
    <button key={step} aria-label={step > 0 ? 'Увеличить масштаб' : 'Уменьшить масштаб'} onClick={() => change(step)}>
      <svg width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor">
        <rect x="1" y="1" width="30" height="30" strokeDasharray="2.5 1.5" />
        <path strokeWidth="1.6" d={step > 0 ? 'M5 27 27 5M21 5h6v6M5 21v6h6' : 'M4 28 13 19M7 19h6v6M28 4 19 13M19 7v6h6'} />
      </svg>
    </button>)}</div>
}

export function Downloads({ files }) {
  return files.map(file => <a className="ke-download" key={file.id} href={fileUrl(file)} download={file.name}>
    <svg width="23" height="28" viewBox="0 0 24 30" fill="none" stroke="var(--ok)" strokeWidth="1.45" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <path d="M3 1.5h13l6 6V27a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 27V3q0-1.5 1-1.5ZM16 2v6h6M12 13v8m-3-3 3 3 3-3M7 21v3h10v-3"/>
    </svg>{file.name}
  </a>)
}

export function rowCount(item) {
  return ({17: 1, 18: 1, 25: 10, 26: 1, 27: 2})[item.exam_number] || 0
}

export function Answer({ item, saved, cells, change, save, busy, error }) {
  const rows = rowCount(item)
  const value = cells.map(x => x.trim()).join(' ').trim()
  const overflow = value.length > MAX_ANSWER_LENGTH
  const gap = !!value && cells.slice(0, cells.findLastIndex(x => x.trim())).some(x => !x.trim())
  function input(i) {
    return <input aria-label={rows ? 'Строка ' + (1 + Math.floor(i/2)) + ', столбец ' + (1 + i%2) : 'Ответ'}
      value={cells[i] ?? ''} disabled={busy} autoComplete="off" maxLength={MAX_ANSWER_LENGTH}
      onChange={e => {
        const next = cells.slice()
        next[i] = e.target.value
        change(next)
      }}
      onPaste={e => {
        if (!rows) return
        const parts = e.clipboardData.getData('text').trim().split(/\s+/)
        if (parts.length < 2) return
        e.preventDefault()
        const next = cells.slice()
        next.splice(i, parts.length, ...parts)
        change(next)
      }}/>
  }
  const tooMany = rows > 0 && (cells.length > rows * 2 || cells.some(x => /\s/.test(x.trim())))
  return <div className={rows ? 'ke-grid' : 'ke-inline'}>
    {rows ? <>
      <strong>Таблица ответов</strong><small>Введите или вставьте числа</small>
      <table><thead><tr><th>№</th><th>1</th><th>2</th></tr></thead>
        <tbody>{Array.from({length: rows}, (_, i) =>
          <tr key={i}><th>{i+1}</th><td>{input(i*2)}</td><td>{input(i*2+1)}</td></tr>)}</tbody>
      </table>
    </> : <label>Ответ {input(0)}</label>}
    <small role="status">{error || (busy ? 'Сохранение…' : tooMany ? 'Слишком много значений. Очистите таблицу.' :
      overflow ? 'Ответ длиннее 255 символов' : gap ? 'Заполните пропуски' :
      value !== saved ? 'Не сохранено' : saved ? 'Сохранено' : '')}</small>
    <div className="ke-actions">
      {rows > 0 && <button className="btn btn--ghost" disabled={busy} onClick={() => change(Array(rows*2).fill(''))}>Очистить</button>}
      <button className="btn" disabled={busy || overflow || gap || tooMany} onClick={() => save(value)}>Сохранить ответ</button>
    </div>
  </div>
}
