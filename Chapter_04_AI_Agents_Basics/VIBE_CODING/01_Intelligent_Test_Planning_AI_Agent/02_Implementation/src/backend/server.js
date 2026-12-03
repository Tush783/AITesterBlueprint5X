import express from 'express';
import { createHash, timingSafeEqual } from 'node:crypto';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AppError } from './errors.js';
import { fetchIssue, testJira } from './jira.js';
import { generatePlan, testGroq, testOllama } from './llm.js';

const here = dirname(fileURLToPath(import.meta.url));

// On Vercel, the owner's environment variables are used only with the app password.
const hosted = Boolean(process.env.VERCEL);

// Locally, load the nearest .env in a parent folder. Variables already set in the shell win.
for (let dir = here; !hosted; dir = dirname(dir)) {
  const file = join(dir, '.env');
  if (existsSync(file)) { process.loadEnvFile(file); break; }
  if (dir === dirname(dir)) break;
}

const env = process.env;
const PORT = Number(env.PORT) || 3040;
const trimSlash = (u) => u.replace(/\/+$/, '');

const owner = {
  jira: { url: trimSlash(env.JIRA_BASE_URL || ''), email: env.JIRA_EMAIL || '', token: env.JIRA_API_TOKEN || '' },
  llm: {
    groqKey: env.GROQ_API_KEY || '',
    groqModel: env.GROQ_MODEL || 'openai/gpt-oss-120b',
    ollamaUrl: env.OLLAMA_URL || 'http://localhost:11434',
    ollamaModel: env.OLLAMA_MODEL || '',
  },
};

const text = (v) => (typeof v === 'string' ? v.trim() : '');

const blank = {
  jira: { url: '', email: '', token: '' },
  llm: { groqKey: '', groqModel: owner.llm.groqModel, ollamaUrl: 'http://localhost:11434', ollamaModel: '' },
};
const digest = (v) => createHash('sha256').update(v).digest();

/** Which server-side credentials this request may use. No APP_PASSWORD set means none. */
function defaultsFor(req) {
  if (!hosted) return owner;
  const sent = req.get('x-app-password');
  if (!sent) return blank;
  if (!env.APP_PASSWORD || !timingSafeEqual(digest(sent), digest(env.APP_PASSWORD))) throw new AppError(401, 'Wrong app password.');
  return owner;
}

/** Combines what the visitor sent with local defaults. Nothing is stored on the server. */
function jiraConfig(req) {
  const { body } = req;
  const defaults = defaultsFor(req);
  const url = trimSlash(text(body?.jira?.url)) || defaults.jira.url;
  // Never send the local .env token to a different address.
  const token = text(body?.jira?.token) || (url === defaults.jira.url ? defaults.jira.token : '');
  // A public server must not be usable to call arbitrary addresses.
  if (hosted && url && !/^https:\/\/[a-z0-9-]+\.atlassian\.net$/i.test(url)) {
    throw new AppError(400, 'The Jira URL must look like https://your-company.atlassian.net');
  }
  return { url, email: text(body?.jira?.email) || defaults.jira.email, token };
}

function llmConfig(req, provider = req.body?.llm?.provider === 'ollama' ? 'ollama' : 'groq') {
  const { body } = req;
  const defaults = defaultsFor(req);
  if (hosted && provider === 'ollama') throw new AppError(400, 'Ollama works only when you run this app on your own computer.');
  const pick = (name) => text(body?.llm?.[name]) || defaults.llm[name];
  return { provider, groqKey: pick('groqKey'), groqModel: pick('groqModel'), ollamaUrl: pick('ollamaUrl'), ollamaModel: pick('ollamaModel') };
}

const app = express();

// Locally, only answer requests addressed to this machine (blocks DNS rebinding).
app.use((req, res, next) =>
  hosted || ['localhost', '127.0.0.1'].includes(req.hostname) ? next() : res.status(403).json({ error: 'Forbidden host.' }));
app.use(express.json({ limit: '20kb' }));

app.get('/api/settings', (req, res) => {
  const defaults = defaultsFor(req);
  res.json({
  hosted,
  passwordAvailable: hosted && Boolean(env.APP_PASSWORD),
  jira: { url: defaults.jira.url, email: defaults.jira.email, hasToken: Boolean(defaults.jira.token) },
  llm: { hasGroqKey: Boolean(defaults.llm.groqKey), groqModel: defaults.llm.groqModel, ollamaUrl: defaults.llm.ollamaUrl, ollamaModel: defaults.llm.ollamaModel },
  });
});

app.post('/api/test/jira', async (req, res) => {
  const user = await testJira(jiraConfig(req));
  res.json({ message: `Connected to Jira as ${user}.` });
});

app.post('/api/test/groq', async (req, res) => {
  const llm = llmConfig(req, 'groq');
  await testGroq(llm);
  res.json({ message: `Groq connected. Model: ${llm.groqModel}.` });
});

app.post('/api/test/ollama', async (req, res) => {
  const model = await testOllama(llmConfig(req, 'ollama'));
  res.json({ message: `Ollama connected. Model: ${model}.`, ollamaModel: model });
});

app.post('/api/test-plan', async (req, res) => {
  const key = text(req.body?.issueKey).toUpperCase();
  if (!/^[A-Z][A-Z0-9_]+-\d+$/.test(key)) throw new AppError(400, 'Enter a Jira issue ID such as QA-123.');
  const llm = llmConfig(req);
  if (llm.provider === 'ollama' && !llm.ollamaModel) llm.ollamaModel = await testOllama(llm);
  const issue = await fetchIssue(jiraConfig(req), key);
  const result = await generatePlan(llm, issue);
  res.json({
    ...result,
    source: { key: issue.key, title: issue.title, url: issue.url, status: issue.status, updated: issue.updated },
  });
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));
app.use(express.static(join(here, '../../dist')));

app.use((err, req, res, next) => {
  if (err instanceof AppError) return res.status(err.status).json({ error: err.message });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid request.' });
  console.error('Unexpected error:', err.name);
  res.status(500).json({ error: 'Unexpected server error.' });
});

if (!hosted) {
  app.listen(PORT, '127.0.0.1', (err) => {
    if (err) { console.error(`Could not start: ${err.message}`); process.exit(1); }
    console.log(`Test Plan Generator running at http://localhost:${PORT}`);
  });
}

export default app;
