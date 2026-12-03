import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import './style.css';

async function api(path, body, password) {
  let res;
  try {
    res = await fetch(path, {
      method: body ? 'POST' : 'GET',
      headers: { ...(body && { 'Content-Type': 'application/json' }), ...(password && { 'X-App-Password': password }) },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error('Cannot reach the backend. Is it running?');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error ?? 'Request failed.');
  return data;
}

function MainPage({ settings }) {
  const [issueKey, setIssueKey] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (loading || !issueKey.trim()) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      setResult(await api('/api/test-plan', { issueKey, ...toPayload(settings) }, settings.password));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="box page">
      <h2>Main page</h2>
      <div className="box reply" aria-live="polite">
        {loading && <p className="center">Reading Jira and writing the test plan…</p>}
        {error && <p className="error" role="alert">{error}</p>}
        {!loading && !error && !result && <p className="center muted">Reply with Test Plan</p>}
        {result && (
          <>
            <p className="source">
              Source: <a href={result.source.url} target="_blank" rel="noreferrer">{result.source.key}</a> · {result.source.status} · {result.model}
              {result.truncated && ' · Jira content was long and got truncated'}
              <button type="button" onClick={() => navigator.clipboard.writeText(result.plan)}>Copy</button>
            </p>
            <Markdown remarkPlugins={[remarkGfm]}>{result.plan}</Markdown>
          </>
        )}
      </div>
      <form className="prompt" onSubmit={submit}>
        <input className="box" value={issueKey} onChange={(e) => setIssueKey(e.target.value)} placeholder="Prompt (JIRA Ticket), e.g. QA-123" aria-label="Jira issue ID" />
        <button disabled={loading || !issueKey.trim()}>{loading ? 'Generating…' : 'Generate'}</button>
      </form>
    </section>
  );
}

const BLANK = { password: '', url: '', email: '', token: '', provider: 'groq', groqKey: '', groqModel: '', ollamaUrl: '', ollamaModel: '' };
const ENV_KEYS = {
  JIRA_BASE_URL: 'url', JIRA_EMAIL: 'email', JIRA_API_TOKEN: 'token', GROQ_API_KEY: 'groqKey',
  GROQ_MODEL: 'groqModel', OLLAMA_URL: 'ollamaUrl', OLLAMA_MODEL: 'ollamaModel',
};

const toPayload = ({ password, url, email, token, ...llm }) => ({ jira: { url, email, token }, llm });

/** Reads KEY=value lines in the browser. Only the keys listed above are used. */
function parseEnv(content) {
  const found = {};
  for (const line of content.split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (!m || !ENV_KEYS[m[1]]) continue;
    const quoted = m[2].match(/^(["'])(.*)\1/);
    const value = quoted ? quoted[2] : m[2].replace(/\s+#.*$/, '');
    if (value) found[ENV_KEYS[m[1]]] = value;
  }
  return found;
}

function SettingsPage({ info, form, setForm, loadError, unlock }) {
  const [status, setStatus] = useState({});
  const [busy, setBusy] = useState('');

  async function loadEnv(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 50000) return setStatus({ env: { error: 'That file is too large to be a .env file.' } });
    const found = parseEnv(await file.text());
    const names = Object.keys(ENV_KEYS).filter((k) => ENV_KEYS[k] in found);
    setForm((f) => ({ ...f, ...found }));
    setStatus({ env: names.length ? { ok: `Loaded: ${names.join(', ')}` } : { error: 'No supported keys found in that file.' } });
  }

  async function submitPassword(e) {
    e.preventDefault();
    setStatus((s) => ({ ...s, password: null }));
    try {
      await unlock(form.password);
      setStatus((s) => ({ ...s, password: { ok: 'Unlocked. The built-in Jira and Groq settings are in use.' } }));
    } catch (err) {
      setStatus((s) => ({ ...s, password: { error: err.message } }));
    }
  }

  async function test(name) {
    setBusy(name);
    const area = name === 'jira' ? 'jira' : 'llm';
    setStatus((s) => ({ ...s, [area]: null }));
    try {
      const data = await api(`/api/test/${name}`, toPayload(form), form.password);
      if (area === 'llm') setForm((f) => ({ ...f, provider: name, ...(data.ollamaModel && { ollamaModel: data.ollamaModel }) }));
      setStatus((s) => ({ ...s, [area]: { ok: data.message } }));
    } catch (e) {
      setStatus((s) => ({ ...s, [area]: { error: e.message } }));
    } finally {
      setBusy('');
    }
  }

  const field = (id, label, props) => (
    <label>
      {label}
      <input value={form[id]} onChange={(e) => setForm({ ...form, [id]: e.target.value })} {...props} />
    </label>
  );
  const note = (s) => s && <p role="status" className={s.error ? 'error' : 'ok'}>{s.error ?? s.ok}</p>;
  const kept = (has) => (has ? 'Configured. Leave blank to keep.' : 'Required');

  return (
    <section className="box page">
      <h2>Settings</h2>
      {loadError && <p className="error" role="alert">{loadError}</p>}
      {info?.passwordAvailable && (
        <form className="box" onSubmit={submitPassword}>
          <h3>App password</h3>
          {field('password', 'Password', { type: 'password', autoComplete: 'off' })}
          <button disabled={!form.password}>Unlock</button>
          {note(status.password)}
        </form>
      )}
      <div className="box">
        <h3>Load your .env file</h3>
        <input type="file" onChange={loadEnv} aria-label="Choose .env file" />
        <p className="muted">Or type the values below. They are kept only in this tab and are gone after a refresh. They pass through this app's server to reach Jira and the LLM, and are not saved there.</p>
        {note(status.env)}
      </div>
      <form className="box" onSubmit={(e) => { e.preventDefault(); test('jira'); }}>
        <h3>JIRA Connection</h3>
        {field('token', 'Token', { type: 'password', autoComplete: 'off', placeholder: kept(info?.jira.hasToken) })}
        {field('email', 'Email', { type: 'email' })}
        {field('url', 'URL', { type: 'url', placeholder: 'https://your-company.atlassian.net' })}
        <button disabled={Boolean(busy)}>{busy === 'jira' ? 'Testing…' : 'Test Connection'}</button>
        {note(status.jira)}
      </form>
      <div className="box">
        <h3>LLM Configuration</h3>
        <p><b>1. Ollama Connection</b></p>
        {info?.hosted ? <p className="muted">Available only when you run the app on your own computer.</p> : (
          <>
            {field('ollamaUrl', 'URL')}
            {field('ollamaModel', 'Model', { placeholder: 'Blank = first installed model' })}
          </>
        )}
        <p><b>2. <a href="https://console.groq.com/keys" target="_blank" rel="noreferrer">↗ Groq.com</a> (API Key)</b></p>
        {field('groqKey', 'API Key', { type: 'password', autoComplete: 'off', placeholder: kept(info?.llm.hasGroqKey) })}
        <div className="row">
          {!info?.hosted && <button type="button" disabled={Boolean(busy)} onClick={() => test('ollama')}>{busy === 'ollama' ? 'Testing…' : 'Test Local LLM'}</button>}
          <button type="button" disabled={Boolean(busy)} onClick={() => test('groq')}>{busy === 'groq' ? 'Testing…' : 'Test Groq.com'}</button>
        </div>
        {note(status.llm)}
        <p className="muted">In use: {form.provider === 'groq' ? 'Groq' : 'Ollama'} (the last one tested successfully)</p>
      </div>
    </section>
  );
}

function App() {
  const [page, setPage] = useState('main');
  // Settings live in memory only: no browser storage, nothing saved on the server.
  const [form, setForm] = useState(BLANK);
  const [info, setInfo] = useState(null);
  const [loadError, setLoadError] = useState('');

  async function loadSettings(password) {
      const s = await api('/api/settings', null, password);
      setInfo(s);
      setForm((f) => ({ ...f, url: f.url || s.jira.url, email: f.email || s.jira.email, ollamaUrl: f.ollamaUrl || s.llm.ollamaUrl, ollamaModel: f.ollamaModel || s.llm.ollamaModel }));
  }
  useEffect(() => {
    loadSettings().catch((e) => setLoadError(e.message));
  }, []);
  return (
    <>
      <nav>
        <h1>Jira Test Plan Generator</h1>
        {[['main', 'Main page'], ['settings', 'Settings']].map(([id, label]) => (
          <button key={id} className={page === id ? 'active' : ''} onClick={() => setPage(id)}>{label}</button>
        ))}
      </nav>
      {/* Both stay mounted so input and results survive switching pages. */}
      <div hidden={page !== 'main'}><MainPage settings={form} /></div>
      <div hidden={page !== 'settings'}><SettingsPage info={info} form={form} setForm={setForm} loadError={loadError} unlock={loadSettings} /></div>
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
