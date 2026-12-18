import { useEffect, useState } from 'react'
import { readExamFile } from '../api.js'
import workerCode from './pythonWorker.js?raw'

// Непрозрачный origin отделяет программы ученика от хранилища сайта.
// Удаление фрейма останавливает и его Worker, включая бесконечные циклы.
const frame = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' https://cdn.jsdelivr.net/pyodide/v0.28.3/full/; connect-src https://cdn.jsdelivr.net/pyodide/v0.28.3/full/ https://files.pythonhosted.org/packages/; worker-src blob:">
<script>
onmessage = ({ data, ports }) => {
  const worker = new Worker(URL.createObjectURL(new Blob([data.source], {type:'text/javascript'})))
  worker.onmessage = event => ports[0].postMessage(event.data)
  worker.onerror = event => ports[0].postMessage(event.message || 'Ошибка запуска Python')
  worker.postMessage(data.job)
}
</script>`

function Run({ job, finish }) {
  useEffect(() => {
    const iframe = document.createElement('iframe')
    iframe.hidden = true
    iframe.sandbox = 'allow-scripts'
    const channel = new MessageChannel()
    channel.port1.onmessage = ({data}) => finish(String(data).slice(0, 68000))
    iframe.onload = () => iframe.contentWindow.postMessage({source: workerCode, job}, '*', [channel.port2])
    iframe.srcdoc = frame
    document.body.append(iframe)
    const timeout = setTimeout(() => finish('Время выполнения истекло. Попробуйте ещё раз.'), 90000)
    return () => {
      clearTimeout(timeout)
      channel.port1.close()
      iframe.onload = null
      iframe.remove()
    }
  }, [job, finish])
  return null
}

export default function PythonEditor({ item, visible, close }) {
  const [work, setWork] = useState({})
  if (!visible) return null
  const key = item.position
  return <Editor key={key} item={item} state={work[key] ?? {}}
    update={patch => setWork(all => ({...all, [key]: {...all[key], ...patch}}))} close={close}/>
}

function Editor({ item, state, update, close }) {
  const [files, setFiles] = useState(null)
  const [error, setError] = useState('')
  const [job, setJob] = useState(null)
  const [output, setOutput] = useState(null)
  const [selected, setSelected] = useState(0)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    const ctrl = new AbortController()
    Promise.all(item.attachments.map(async file => ({
      name: file.name, bytes: await readExamFile(file, ctrl.signal),
    }))).then(data => {
      if (!ctrl.signal.aborted) setFiles(data)
    }).catch(e => { if (!ctrl.signal.aborted) setError(e.message) })
    return () => ctrl.abort()
  }, [item, retry])
  const all = [...(files ?? []), ...(state.extra ?? [])]
  const file = all[selected]
  const code = state.code ?? ''
  const running = !!job && output === null
  const names = all.map(f => f.name)
  const invalid = names.some(n => !n || /[\\/]/.test(n) || n === '..' || n === '.') || new Set(names).size !== names.length
  async function add(e) {
    const f = e.target.files[0]
    if (!f) return
    e.target.value = ''
    if (names.includes(f.name)) return setOutput('Файл с таким именем уже есть')
    try {
      const bytes = await f.arrayBuffer()
      update({extra: [...(state.extra ?? []), {name:f.name, bytes}]})
      setSelected(all.length)
    } catch { setOutput('Не удалось прочитать файл') }
  }
  function indent(e) {
    if (e.key !== 'Enter' || e.shiftKey) return
    const input = e.currentTarget
    const line = code.slice(0, input.selectionStart).split('\n').at(-1)
    const spaces = line.match(/^\s*/)[0] + (line.trimEnd().endsWith(':') ? '    ' : '')
    if (!spaces) return
    e.preventDefault()
    input.setRangeText('\n' + spaces, input.selectionStart, input.selectionEnd, 'end')
    update({code: input.value})
  }
  return <section className="ke-py">
    <div className="ke-actions">
      <strong>main.py</strong>
      <small>Python · до 90 с</small>
      {running ? <button className="btn" onClick={() => setOutput('Остановлено')}>Остановить</button> :
        <button className="btn" disabled={!files || invalid || !code.trim()} onClick={() => {setOutput(null); setJob({code, files: all})}}>▷ Запустить</button>}
      <button aria-label="Закрыть Python" onClick={close}>×</button>
    </div>
    <div className="ke-editor">
      <div>
        <label>Файлы <input type="file" accept=".txt,.csv,.xlsx" onChange={add} disabled={running || !files}/></label>
        {error && <button onClick={() => {setError(''); setRetry(retry+1)}}>{error} · Повторить</button>}
        {!files && !error && 'Загрузка…'}
        {invalid && <p className="error">Проверьте имена файлов и дубликаты</p>}
        {all.map((f,i) => <button key={i} aria-pressed={i===selected} onClick={() => setSelected(i)}>{f.name}</button>)}
        {file && (selected >= files.length) && <button disabled={running} onClick={() => {
          update({extra:state.extra.filter(f => f !== file)}); setSelected(0)
        }}>Убрать файл</button>}
        {file && /\.(txt|csv)$/i.test(file.name) && <pre>{new TextDecoder().decode(file.bytes.slice(0,512)).split('\n').slice(0,4).join('\n')}</pre>}
      </div>
      <div>
        <textarea onKeyDown={indent} spellCheck={false} aria-label="Код Python" value={code} onChange={e => update({code:e.target.value})}
          placeholder={file ? (/\.xlsx$/i.test(file.name) ? 'from openpyxl import load_workbook\nbook = load_workbook('+JSON.stringify(file.name)+')' : 'with open('+JSON.stringify(file.name)+') as f:\n    print(f.readline())') : 'print(2 ** 10)'}/>
        <pre aria-live="polite">{running ? 'Запускаем Python…' : output ?? 'Консоль'}</pre>
        {running && <Run job={job} finish={setOutput}/>}
      </div>
    </div>
  </section>
}
