/* global importScripts, loadPyodide */
// Одно выполнение в отдельном Worker. Внутри нет токена или состояния приложения.
self.onmessage = async ({ data: { code, files } }) => {
  const base = 'https://cdn.jsdelivr.net/pyodide/v0.28.3/full/'
  let output = ''
  const write = line => {
    if (output.length < 64000) output += line.slice(0, 64000 - output.length) + '\n'
  }
  try {
    importScripts(base + 'pyodide.js')
    const py = await loadPyodide({ indexURL: base, stdout: write, stderr: write })
    if (code.includes('openpyxl') || files.some(f => /\.xlsx$/i.test(f.name))) {
      await py.loadPackage([
        'https://files.pythonhosted.org/packages/c1/8b/5fe2cc11fee489817272089c4203e679c63b570a5aaeb18d852ae3cbba6a/et_xmlfile-2.0.0-py3-none-any.whl',
        'https://files.pythonhosted.org/packages/c0/da/977ded879c29cbd04de313843e76868e6e13408a94ed6b987245dc7c8506/openpyxl-3.1.5-py2.py3-none-any.whl',
      ], { messageCallback: () => {} })
    }
    py.FS.mkdir('/exam')
    py.FS.chdir('/exam')
    for (const file of files) py.FS.writeFile(file.name, new Uint8Array(file.bytes))
    await py.runPythonAsync(code)
    if (output.length >= 64000) output += '\nВывод ограничен 64 000 символами.'
    self.postMessage(output || 'Выполнено без вывода')
  } catch (error) {
    self.postMessage(output + error.message)
  }
}
