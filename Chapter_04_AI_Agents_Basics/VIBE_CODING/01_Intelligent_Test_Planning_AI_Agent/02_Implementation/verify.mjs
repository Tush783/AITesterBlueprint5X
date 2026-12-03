// Checks with a MOCK Jira (fictional issue). Add --live-llm to generate with the real Groq model.
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const live = process.argv.includes('--live-llm');
const template = readFileSync(new URL('./src/backend/Test_Plan_Template.md', import.meta.url), 'utf8');
let mockPlan = template;

const mock = createServer((req, res) => {
  const send = (code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
  assert.ok(['GET', 'POST'].includes(req.method));
  if (req.url === '/api/tags') return send(200, { models: [{ name: 'mock-model' }] });
  if (req.url === '/api/chat') return send(200, { message: { content: mockPlan } });
  assert.equal(req.method, 'GET', 'Jira must be read-only');
  if (req.url.includes('/issue/QA-401')) return send(401, {});
  if (req.url.includes('/issue/QA-403')) return send(403, {});
  if (req.url.includes('/issue/QA-404')) return send(404, {});
  send(200, {
    key: 'QA-123',
    names: { customfield_1: 'Acceptance Criteria' },
    fields: {
      summary: 'Password reset link (fictional)',
      status: { name: 'To Do' },
      description: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'A user can request a password reset link by email.' }] }] },
      customfield_1: 'The link expires after 30 minutes.',
    },
  });
}).listen(0, '127.0.0.1');
await new Promise((r) => mock.once('listening', r));
const mockUrl = `http://127.0.0.1:${mock.address().port}`;

const port = 3999;
const server = spawn(process.execPath, ['src/backend/server.js'], {
  env: { ...process.env, PORT: String(port), JIRA_BASE_URL: mockUrl, JIRA_EMAIL: 'mock@example.com', JIRA_API_TOKEN: 'mock-token' },
  stdio: ['ignore', 'pipe', 'inherit'],
});
await new Promise((r) => server.stdout.once('data', r));

const call = async (path, body) => {
  const res = await fetch(`http://127.0.0.1:${port}${path}`, body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { status: res.status, body: await res.json() };
};

try {
  const settings = await call('/api/settings');
  assert.ok(!JSON.stringify(settings.body).includes('mock-token'), 'token must not reach the frontend');
  assert.equal((await call('/api/test-plan', { issueKey: 'bad id' })).status, 400);
  for (const code of [401, 403, 404]) assert.equal((await call('/api/test-plan', { issueKey: `QA-${code}` })).status, code);
  assert.equal((await call('/api/test/jira', { jira: { url: 'https://other.example.com' } })).status, 400);
  assert.equal((await call('/api/test/jira', { jira: { url: 'http://127.0.0.1:1', token: 'x' } })).status, 502);

  if (live) {
    const r = await call('/api/test-plan', { issueKey: 'QA-123' });
    assert.equal(r.status, 200, r.body.error);
    console.log(r.body.plan);
  } else {
    const llm = { provider: 'ollama', ollamaUrl: mockUrl };
    assert.equal((await call('/api/test/ollama', { llm })).status, 200);
    const good = await call('/api/test-plan', { issueKey: 'qa-123', llm });
    assert.equal(good.status, 200, good.body.error);
    assert.ok(good.body.plan.startsWith('# Test Plan — QA-123: Password reset link'));
    mockPlan = '## Wrong section';
    assert.equal((await call('/api/test-plan', { issueKey: 'QA-123', llm })).status, 502);
  }
  // Hosted (Vercel) mode: no server credentials, restricted addresses.
  Object.assign(process.env, { VERCEL: '1', APP_PASSWORD: 'test-password', JIRA_BASE_URL: 'https://mock.atlassian.net', JIRA_EMAIL: 'mock@example.com', JIRA_API_TOKEN: 'server-secret', GROQ_API_KEY: 'server-key' });
  const { default: app } = await import('./src/backend/server.js');
  const pub = app.listen(0, '127.0.0.1');
  await new Promise((r) => pub.once('listening', r));
  const hit = async (path, body) => {
    const res = await fetch(`http://127.0.0.1:${pub.address().port}${path}`, body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return { status: res.status, body: await res.json() };
  };
  const s = (await hit('/api/settings')).body;
  assert.deepEqual([s.hosted, s.jira.url, s.jira.hasToken, s.llm.hasGroqKey], [true, '', false, false]);
  assert.equal((await hit('/api/test/jira', { jira: { url: mockUrl, email: 'a@example.com', token: 'x' } })).status, 400);
  assert.equal((await hit('/api/test/ollama', {})).status, 400);
  assert.equal((await hit('/api/test/groq', {})).status, 400);
  const withPw = async (pw) => {
    const res = await fetch(`http://127.0.0.1:${pub.address().port}/api/settings`, { headers: { 'X-App-Password': pw } });
    return { status: res.status, text: await res.text() };
  };
  assert.equal((await withPw('wrong')).status, 401);
  const open = await withPw('test-password');
  assert.ok(open.status === 200 && JSON.parse(open.text).jira.hasToken);
  assert.ok(!/server-secret|server-key|test-password/.test(open.text), 'secrets must not reach the browser');
  pub.close();
  console.log('\nAll mock checks passed.');
} finally {
  server.kill();
  mock.close();
}
