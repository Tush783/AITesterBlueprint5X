import { AppError, request } from './errors.js';

// Jira Cloud REST API v3 with email + API token. Read-only: GET requests only.
async function jiraGet({ url, email, token }, path) {
  if (!url || !email || !token) {
    const missing = [!url && 'URL', !email && 'email', !token && 'API token'].filter(Boolean).join(', ');
    throw new AppError(400, `Jira configuration is missing: ${missing}.`);
  }
  let base;
  try { base = new URL(url); } catch { throw new AppError(400, 'The Jira URL is not valid.'); }
  const local = ['localhost', '127.0.0.1'].includes(base.hostname);
  if (base.protocol !== 'https:' && !local) throw new AppError(400, 'The Jira URL must start with https://');

  const { res, body } = await request('Jira', url.replace(/\/+$/, '') + path, {
    headers: { Accept: 'application/json', Authorization: `Basic ${Buffer.from(`${email}:${token}`).toString('base64')}` },
  });
  if (res.status === 401) throw new AppError(401, 'Jira authentication failed. Check the email and API token.');
  if (res.status === 403) throw new AppError(403, 'Jira denied permission for this request.');
  if (res.status === 404) throw new AppError(404, 'Not found in Jira. Check the issue ID, the URL, and your access.');
  if (!res.ok) throw new AppError(502, `Jira returned an error (HTTP ${res.status}).`);
  return body;
}

export async function testJira(jira) {
  const me = await jiraGet(jira, '/rest/api/3/myself');
  return me.displayName || 'the configured user';
}

/** Flattens Atlassian Document Format (or a plain value) into text. */
function toText(node) {
  if (node == null) return '';
  if (typeof node !== 'object') return String(node);
  if (Array.isArray(node)) return node.map(toText).filter(Boolean).join(', ');
  if (node.type === 'text') return node.text;
  if (node.type === 'hardBreak') return '\n';
  if (node.attrs?.text) return node.attrs.text; // mentions, emoji, status
  if (node.attrs?.url) return node.attrs.url; // link cards
  if (!node.content) return node.value ?? node.name ?? '';
  const inline = ['paragraph', 'heading', 'codeBlock'].includes(node.type);
  const body = node.content.map(toText).join(inline ? '' : node.type === 'tableRow' ? ' | ' : '\n');
  return node.type === 'listItem' ? `- ${body}` : body;
}

export async function fetchIssue(jira, key) {
  const data = await jiraGet(jira, `/rest/api/3/issue/${encodeURIComponent(key)}?fields=*all&expand=names`);
  const f = data.fields ?? {};
  const acceptance = Object.entries(data.names ?? {})
    .filter(([, name]) => /acceptance criteria/i.test(name))
    .map(([id]) => toText(f[id]).trim())
    .filter(Boolean)
    .join('\n');

  return {
    key: data.key,
    url: `${jira.url.replace(/\/+$/, '')}/browse/${data.key}`,
    title: f.summary ?? '',
    type: f.issuetype?.name ?? '',
    status: f.status?.name ?? '',
    priority: f.priority?.name ?? '',
    labels: f.labels ?? [],
    components: (f.components ?? []).map((c) => c.name),
    fixVersions: (f.fixVersions ?? []).map((v) => v.name),
    dueDate: f.duedate ?? '',
    updated: f.updated ?? '',
    assignee: f.assignee?.displayName ?? '',
    reporter: f.reporter?.displayName ?? '',
    sprint: Object.entries(data.names ?? {})
      .filter(([, name]) => name === 'Sprint')
      .flatMap(([id]) => f[id] ?? [])
      .map((s) => [s.name, s.state, s.startDate, s.endDate].filter(Boolean).join(' | ')),
    environment: toText(f.environment),
    description: toText(f.description),
    acceptanceCriteria: acceptance,
    subtasks: (f.subtasks ?? []).map((s) => `${s.key}: ${s.fields?.summary ?? ''}`),
    linkedIssues: (f.issuelinks ?? []).map((l) => {
      const other = l.outwardIssue ?? l.inwardIssue;
      return `${l.outwardIssue ? l.type?.outward : l.type?.inward} ${other?.key}: ${other?.fields?.summary ?? ''}`;
    }),
    comments: (f.comment?.comments ?? []).slice(-10).map((c) => toText(c.body)),
  };
}
