import { STATUS_BY_ID, PRIORITY_BY_ID, STATUSES } from './constants';
import { todayISO, parseISO, toISODate } from './dates';

export const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

export const EMPTY_JOB = {
  companyName: '',
  role: '',
  jobUrl: '',
  resumeUsed: '',
  appliedDate: '',
  salaryRange: '',
  location: '',
  notes: '',
  interviewRound: '',
  hrContacts: [],
  rejectedDate: '',
  status: 'applied',
  priority: 'medium',
  followUpDate: '',
  archived: false,
};

const TRACKED = {
  status: (v) => `Moved to ${STATUS_BY_ID[v]?.label ?? v}`,
  resumeUsed: (v) => (v ? `Resume set to ${v}` : 'Resume cleared'),
  priority: (v) => `Priority set to ${PRIORITY_BY_ID[v]?.label ?? v}`,
  followUpDate: (v) => (v ? `Follow-up set for ${v}` : 'Follow-up cleared'),
  appliedDate: (v) => `Applied date changed to ${v}`,
  salaryRange: (v) => (v ? `Salary updated to ${v}` : 'Salary cleared'),
  interviewRound: (v) => (v ? `Interview round set to ${v}` : 'Interview round cleared'),
  hrContacts: (v) => (v?.length ? `HR contacts updated (${v.length})` : 'HR contacts cleared'),
  notes: () => 'Notes updated',
  archived: (v) => (v ? 'Archived' : 'Restored from archive'),
};

export function createJob(fields) {
  const now = new Date().toISOString();
  const job = { ...EMPTY_JOB, ...fields, id: uid(), createdAt: now, updatedAt: now };
  if (!job.appliedDate) job.appliedDate = todayISO();
  job.activityLog = [{ type: 'created', timestamp: now, detail: `Added to ${STATUS_BY_ID[job.status]?.label}` }];
  return job;
}

/** Merge changes into a job and append a readable activity entry for each tracked field. */
export function applyChanges(job, changes) {
  const now = new Date().toISOString();
  const log = [...(job.activityLog ?? [])];
  for (const [key, describe] of Object.entries(TRACKED)) {
    if (key in changes && JSON.stringify(changes[key] ?? '') !== JSON.stringify(job[key] ?? '')) {
      log.push({ type: key === 'status' ? 'status_change' : `${key}_change`, timestamp: now, detail: describe(changes[key]), to: changes[key] });
    }
  }
  const editedOther = ['companyName', 'role', 'jobUrl', 'location'].some(
    (k) => k in changes && (changes[k] ?? '') !== (job[k] ?? ''),
  );
  if (editedOther) log.push({ type: 'edit', timestamp: now, detail: 'Details edited' });
  const next = { ...job, ...changes, updatedAt: now, activityLog: log };
  if ('status' in changes && changes.status !== job.status) {
    if (changes.status === 'rejected' && !changes.rejectedDate) next.rejectedDate = todayISO();
    if (changes.status !== 'rejected') next.rejectedDate = '';
  }
  return next;
}

/* ---------- Import / export ---------- */

const STATUS_ALIASES = {
  'follow-up': 'followup', follow_up: 'followup', followup: 'followup', 'follow up': 'followup',
  wishlist: 'wishlist', saved: 'wishlist', applied: 'applied', interview: 'interview',
  interviewing: 'interview', offer: 'offer', rejected: 'rejected', declined: 'rejected',
};
const PRIORITY_ALIASES = { critical: 'high', urgent: 'high', high: 'high', medium: 'medium', normal: 'medium', low: 'low' };

function cleanDate(v) {
  if (!v) return '';
  if (/^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '' : toISODate(d);
}

/** Accepts this app's export, the common `{ jobs: [...] }` shape, or a bare array. */
export function parseImport(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("That file isn't valid JSON.");
  }
  const list = Array.isArray(data) ? data : Array.isArray(data?.jobs) ? data.jobs : null;
  if (!list) throw new Error('No jobs found. Expected an array or an object with a "jobs" list.');

  const now = new Date().toISOString();
  const jobs = [];
  let skipped = 0;
  for (const raw of list) {
    const companyName = String(raw?.companyName ?? raw?.company ?? '').trim();
    const role = String(raw?.role ?? raw?.title ?? raw?.jobTitle ?? '').trim();
    if (!companyName || !role) { skipped++; continue; }
    const status = STATUS_ALIASES[String(raw.status ?? '').toLowerCase()] ?? 'applied';
    jobs.push({
      ...EMPTY_JOB,
      id: String(raw.id || uid()),
      companyName,
      role,
      jobUrl: String(raw.jobUrl ?? raw.url ?? raw.linkedinUrl ?? ''),
      resumeUsed: String(raw.resumeUsed ?? raw.resume ?? ''),
      appliedDate: cleanDate(raw.appliedDate ?? raw.dateApplied) || todayISO(),
      salaryRange: String(raw.salaryRange ?? raw.salary ?? ''),
      location: String(raw.location ?? ''),
      notes: String(raw.notes ?? ''),
      jobDescription: String(raw.jobDescription ?? ''),
      interviewRound: String(raw.interviewRound ?? ''),
      hrContacts: cleanContacts(raw.hrContacts, raw),
      rejectedDate: cleanDate(raw.rejectedDate),
      status,
      priority: PRIORITY_ALIASES[String(raw.priority ?? '').toLowerCase()] ?? 'medium',
      followUpDate: cleanDate(raw.followUpDate),
      archived: Boolean(raw.archived),
      createdAt: raw.createdAt || now,
      updatedAt: raw.updatedAt || now,
      activityLog: Array.isArray(raw.activityLog) && raw.activityLog.length
        ? raw.activityLog.map((e) => ({
            type: e.type === 'status_change' ? 'status_change' : e.type ?? 'note',
            timestamp: e.timestamp ?? now,
            detail: String(e.detail ?? '').replace(/changed to (\w[\w-]*)$/, (m, s) => `changed to ${STATUS_BY_ID[STATUS_ALIASES[s.toLowerCase()]]?.label ?? s}`),
            to: e.to,
          }))
        : [{ type: 'created', timestamp: now, detail: 'Imported' }],
    });
  }
  return { jobs, skipped };
}

export function exportJSON(jobs) {
  return JSON.stringify({ app: 'jobpilot', version: 1, exportedAt: new Date().toISOString(), jobs }, null, 2);
}

export function exportCSV(jobs) {
  const cols = ['companyName', 'role', 'status', 'priority', 'appliedDate', 'followUpDate', 'resumeUsed', 'salaryRange', 'location', 'jobUrl', 'hrContacts', 'rejectedDate', 'notes', 'archived'];
  const esc = (v) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = jobs.map((j) => cols.map((c) => esc(c === 'status' ? STATUS_BY_ID[j.status]?.label : c === 'hrContacts' ? contactsText(j.hrContacts) : j[c])).join(','));
  return [cols.join(','), ...rows].join('\n');
}

export function download(filename, text, type = 'application/json') {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------- Query helpers ---------- */

export function matchesQuery(job, q) {
  if (!q) return true;
  const hay = `${job.companyName} ${job.role} ${job.notes} ${job.location}`.toLowerCase();
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((t) => hay.includes(t));
}

export function sortJobs(list, sort) {
  const byDate = (a, b) => (parseISO(b.appliedDate) ?? 0) - (parseISO(a.appliedDate) ?? 0);
  const arr = [...list];
  switch (sort) {
    case 'oldest': return arr.sort((a, b) => -byDate(a, b));
    case 'priority': return arr.sort((a, b) => (PRIORITY_BY_ID[b.priority]?.rank ?? 0) - (PRIORITY_BY_ID[a.priority]?.rank ?? 0) || byDate(a, b));
    case 'followup': return arr.sort((a, b) => (a.followUpDate || '9999').localeCompare(b.followUpDate || '9999'));
    case 'company': return arr.sort((a, b) => a.companyName.localeCompare(b.companyName));
    default: return arr.sort(byDate);
  }
}

export function groupByStatus(list) {
  const groups = Object.fromEntries(STATUSES.map((s) => [s.id, []]));
  for (const j of list) (groups[j.status] ?? groups.applied).push(j);
  return groups;
}

/** Follow-up dates only matter while a job is still in play. */
export const isOpen = (job) => !job.archived && job.status !== 'rejected';

export function resumeNames(jobs, saved = []) {
  return [...new Set([...saved, ...jobs.map((j) => j.resumeUsed).filter(Boolean)])].sort();
}

export function isValidUrl(v) {
  if (!v) return true;
  try {
    const u = new URL(v);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Date this application was rejected: the saved date, else the day it was moved to Rejected. */
export function rejectedOn(job) {
  if (job.status !== 'rejected') return '';
  if (job.rejectedDate) return job.rejectedDate;
  const hit = [...(job.activityLog ?? [])].reverse().find((a) => a.type === 'status_change' && a.to === 'rejected');
  return hit ? toISODate(new Date(hit.timestamp)) : '';
}

/* ---------- HR contacts ---------- */

export const newContact = () => ({ id: uid(), name: '', email: '', phone: '' });
export const contactsText = (list) => (list ?? []).map((c) => [c.name, c.email, c.phone].filter(Boolean).join(' / ')).join('; ');

/** Accepts `hrContacts: [...]`, or older single `hrEmail` / `hrPhone` fields. */
export function cleanContacts(list, raw = {}) {
  const src = Array.isArray(list) ? list : [{ name: raw.hrName, email: raw.hrEmail ?? raw.recruiterEmail, phone: raw.hrPhone ?? raw.recruiterPhone }];
  return src
    .map((c) => ({ id: String(c?.id || uid()), name: String(c?.name ?? '').trim(), email: String(c?.email ?? '').trim(), phone: String(c?.phone ?? '').trim() }))
    .filter((c) => c.name || c.email || c.phone);
}

const sameContact = (a, b) => (a.email && b.email ? a.email.toLowerCase() === b.email.toLowerCase() : a.phone && b.phone ? a.phone.replace(/\D/g, '') === b.phone.replace(/\D/g, '') : false);

/** All HR contacts saved against a company (any role), without duplicates. */
export function companyContacts(jobs, companyName) {
  const key = (companyName ?? '').trim().toLowerCase();
  const out = [];
  if (!key) return out;
  for (const j of jobs) {
    if (j.companyName.trim().toLowerCase() !== key) continue;
    for (const c of j.hrContacts ?? []) if (!out.some((o) => sameContact(o, c))) out.push(c);
  }
  return out;
}

const DUMMY_NAMES = ['Priya Nair', 'Rohan Gupta', 'Meera Iyer', 'Karan Shah', 'Anjali Rao', 'Vikram Das'];

/** Made-up HR contacts (example.com, fake numbers) so the feature is visible before real ones are added. */
export function dummyContacts(job, i = 0) {
  const slug = job.companyName.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'company';
  const a = DUMMY_NAMES[i % DUMMY_NAMES.length];
  const out = [{ id: uid(), name: a, email: `careers@${slug}.example.com`, phone: `+91 80 4${String(100 + i).padStart(3, '0')} 2${String(10 + job.companyName.length).padStart(2, '0')}0` }];
  if (i % 3 === 0) { const b = DUMMY_NAMES[(i + 3) % DUMMY_NAMES.length]; out.push({ id: uid(), name: b, email: `talent.${b.split(' ')[0].toLowerCase()}@${slug}.example.com`, phone: '' }); }
  return out;
}
