import { useMemo, useState } from 'react';
import { Search, Mail, Phone, Download, Copy, RotateCw, History } from 'lucide-react';
import { STATUS_BY_ID } from '../lib/constants';
import { addMonths, daysUntil, formatDate, todayISO } from '../lib/dates';
import { rejectedOn, download, companyContacts, contactsText } from '../lib/jobs';
import { StatusPill, useToast } from './ui';

const REAPPLY_MONTHS = 6;

function rows(jobs) {
  return jobs
    .filter((j) => j.status !== 'wishlist')
    .map((j) => {
      const rej = rejectedOn(j);
      const reapply = rej ? addMonths(rej, REAPPLY_MONTHS) : '';
      return { job: j, rej, reapply, wait: reapply ? daysUntil(reapply) : null };
    })
    .sort((a, b) => a.job.companyName.localeCompare(b.job.companyName) || b.job.appliedDate.localeCompare(a.job.appliedDate));
}

const FILTERS = [
  { id: 'all', label: 'All applied' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'ready', label: 'Can reapply now' },
];

export function CompanyHistory({ jobs, onOpen }) {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const all = useMemo(() => rows(jobs), [jobs]);
  const ready = (r) => r.rej && r.wait !== null && r.wait <= 0;
  const shown = all.filter((r) => {
    if (filter === 'rejected' && !r.rej) return false;
    if (filter === 'ready' && !ready(r)) return false;
    const hay = `${r.job.companyName} ${r.job.role} ${contactsText(companyContacts(jobs, r.job.companyName))}`.toLowerCase();
    return !q.trim() || hay.includes(q.trim().toLowerCase());
  });
  const counts = { all: all.length, rejected: all.filter((r) => r.rej).length, ready: all.filter(ready).length };

  const copy = async (t, msg) => { try { await navigator.clipboard.writeText(t); toast(msg); } catch { toast('Copy is blocked here. Select the text instead.'); } };
  const exportCsv = () => {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const head = ['Company', 'Role', 'Status', 'Applied on', 'Rejected on', 'Reapply from', 'HR contacts'];
    const body = shown.map((r) => [r.job.companyName, r.job.role, STATUS_BY_ID[r.job.status]?.label, r.job.appliedDate, r.rej, r.reapply, contactsText(companyContacts(jobs, r.job.companyName))].map(esc).join(','));
    download(`jobpilot-company-history-${todayISO()}.csv`, [head.join(','), ...body].join('\n'), 'text/csv');
  };

  return (
    <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 sm:px-6 py-6" aria-label="Job History">
      <h1 className="flex items-center gap-2 text-[26px] font-semibold tracking-tight text-ink"><History className="text-[var(--accent)]" size={24} />Job History</h1>
      <p className="mt-1 max-w-[70ch] text-[14.5px] text-muted">Every company you have applied to, with the dates and HR contact. After a rejection, the date you can reapply is {REAPPLY_MONTHS} months later.</p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
          <input className="field pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search company, role or email" aria-label="Search company history" />
        </div>
        <div className="flex rounded-xl bg-sunken p-1" role="group" aria-label="Filter">
          {FILTERS.map((f) => (
            <button key={f.id} onClick={() => setFilter(f.id)} aria-pressed={filter === f.id}
              className={`rounded-lg px-3 h-8 text-[13px] font-medium whitespace-nowrap ${filter === f.id ? 'bg-surface text-ink shadow-[var(--shadow)]' : 'text-muted hover:text-ink'}`}>
              {f.label} <span className="tnum text-faint">{counts[f.id]}</span>
            </button>
          ))}
        </div>
        <span className="flex-1" />
        <button className="btn btn-outline" onClick={exportCsv} disabled={!shown.length}><Download size={15} />Export CSV</button>
      </div>

      {!shown.length ? (
        <p className="mt-6 rounded-2xl border border-dashed border-line p-8 text-center text-[14px] text-muted">
          {all.length ? 'No applications match this filter.' : 'Applications you add to the board will be listed here.'}
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-surface">
          <table className="w-full min-w-[980px] text-left text-[13.5px]">
            <thead className="border-b border-line text-[12.5px] text-muted">
              <tr>{['Company', 'Status', 'Applied on', 'Rejected on', 'Reapply from', 'HR contacts'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-medium">{h}</th>)}</tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const { job } = r;
                return (
                  <tr key={job.id} className="border-b border-line last:border-0 hover:bg-raised/60">
                    <td className="px-4 py-3">
                      <button className="text-left" onClick={() => onOpen?.(job)}>
                        <span className="block font-medium text-ink hover:text-[var(--accent)]">{job.companyName}</span>
                        <span className="block text-[12.5px] text-muted">{job.role}</span>
                      </button>
                    </td>
                    <td className="px-4 py-3"><StatusPill status={job.status} /></td>
                    <td className="tnum px-4 py-3 whitespace-nowrap">{formatDate(job.appliedDate, { year: true })}</td>
                    <td className="tnum px-4 py-3 whitespace-nowrap">{r.rej ? formatDate(r.rej, { year: true }) : <span className="text-faint">–</span>}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {!r.rej ? <span className="text-faint">–</span> : ready(r)
                        ? <span className="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_oklab,var(--st-offer)_16%,transparent)] px-2.5 py-1 text-[12.5px] font-medium text-ink"><RotateCw size={12} />Can reapply now</span>
                        : <span className="tnum">{formatDate(r.reapply, { year: true })}<span className="block text-[12px] text-muted">in {r.wait} days</span></span>}
                    </td>
                    <td className="px-4 py-3">
                      {(() => {
                        const list = companyContacts(jobs, job.companyName);
                        if (!list.length) return <span className="text-faint">Not added</span>;
                        return (
                          <ul className="space-y-2">
                            {list.map((c) => (
                              <li key={c.id} className="text-[13px] leading-snug">
                                {c.name && <span className="block font-medium text-ink">{c.name}</span>}
                                {c.email && (
                                  <span className="flex items-center gap-1">
                                    <a className="inline-flex items-center gap-1.5 underline decoration-line-strong hover:text-[var(--accent)]" href={`mailto:${c.email}`}><Mail size={12} className="shrink-0 text-faint" />{c.email}</a>
                                    <button className="icon-btn size-6" onClick={() => copy(c.email, 'Email copied')} aria-label={`Copy ${c.email}`}><Copy size={12} /></button>
                                  </span>
                                )}
                                {c.phone && <a className="tnum inline-flex items-center gap-1.5 underline decoration-line-strong hover:text-[var(--accent)]" href={`tel:${c.phone.replace(/[^\d+]/g, '')}`}><Phone size={12} className="text-faint" />{c.phone}</a>}
                              </li>
                            ))}
                          </ul>
                        );
                      })()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-[12.5px] text-faint">Sample contacts use example.com addresses and made-up numbers. Replace them from each job's Edit form.</p>
    </main>
  );
}
