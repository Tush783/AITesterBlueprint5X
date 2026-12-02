import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ExternalLink } from 'lucide-react';
import { STATUSES, PRIORITY_BY_ID, statusColor } from '../lib/constants';
import { daysSince, formatDate } from '../lib/dates';
import { StatusPill, PriorityMark } from './ui';
import { Highlight, FollowUpBadge } from './JobCard';
import { isLinkedInUrl } from '../lib/linkedin';
import { LinkedInLogo } from './LinkedInLogo';

const ORDER = Object.fromEntries(STATUSES.map((s, i) => [s.id, i]));

const COLS = [
  { id: 'company', label: 'Company and role', get: (j) => j.companyName.toLowerCase() },
  { id: 'status', label: 'Stage', get: (j) => ORDER[j.status] },
  { id: 'applied', label: 'Applied', get: (j) => j.appliedDate },
  { id: 'age', label: 'Age', get: (j) => daysSince(j.appliedDate) ?? 0, num: true },
  { id: 'follow', label: 'Follow up', get: (j) => j.followUpDate || '9999' },
  { id: 'resume', label: 'Resume', get: (j) => j.resumeUsed.toLowerCase() },
  { id: 'salary', label: 'Salary', get: (j) => j.salaryRange },
  { id: 'priority', label: 'Priority', get: (j) => PRIORITY_BY_ID[j.priority]?.rank ?? 0, num: true },
];

export function ListView({ jobs, query, onOpen }) {
  const [sort, setSort] = useState({ id: 'applied', dir: 'desc' });
  const rows = useMemo(() => {
    const col = COLS.find((c) => c.id === sort.id);
    const sorted = [...jobs].sort((a, b) => {
      const x = col.get(a), y = col.get(b);
      return x < y ? -1 : x > y ? 1 : 0;
    });
    return sort.dir === 'desc' ? sorted.reverse() : sorted;
  }, [jobs, sort]);

  const toggle = (id) => setSort((s) => (s.id === id ? { id, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { id, dir: 'asc' }));

  if (!jobs.length) {
    return <p className="px-6 py-16 text-center text-muted">No jobs match these filters.</p>;
  }

  return (
    <div className="px-4 sm:px-6 pb-8">
      <div className="scroll-quiet overflow-x-auto rounded-2xl border border-line bg-surface shadow-[var(--shadow)]">
        <table className="w-full min-w-[920px] text-left text-[14px]">
          <thead>
            <tr className="border-b border-line">
              {COLS.map((c) => (
                <th key={c.id} scope="col" aria-sort={sort.id === c.id ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  className="px-4 py-2.5 font-medium text-[13px] text-muted whitespace-nowrap">
                  <button onClick={() => toggle(c.id)} className="inline-flex items-center gap-1 hover:text-ink">
                    {c.label}
                    {sort.id === c.id && (sort.dir === 'asc' ? <ArrowUp size={13} /> : <ArrowDown size={13} />)}
                  </button>
                </th>
              ))}
              <th className="w-10"><span className="sr-only">Link</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((j) => (
              <tr key={j.id} onClick={() => onOpen(j)} style={{ '--c': statusColor(j.status) }}
                className={`cursor-pointer border-b border-line last:border-0 hover:bg-raised ${j.archived ? 'opacity-60' : ''}`}>
                <td className="relative px-4 py-3 before:absolute before:left-0 before:top-2 before:bottom-2 before:w-[3px] before:rounded-r before:bg-[var(--c)]">
                  <button className="text-left" onClick={(e) => { e.stopPropagation(); onOpen(j); }}>
                    <span className="display block text-[15px] font-semibold"><Highlight text={j.companyName} query={query} /></span>
                    <span className="block text-[13px] text-muted"><Highlight text={j.role} query={query} /></span>
                  </button>
                </td>
                <td className="px-4 py-3"><StatusPill status={j.status} /></td>
                <td className="px-4 py-3 tnum whitespace-nowrap text-muted">{formatDate(j.appliedDate)}</td>
                <td className="px-4 py-3 tnum text-muted">{daysSince(j.appliedDate)}d</td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <FollowUpBadge job={j} compact /> {!j.followUpDate ? <span className="text-faint">—</span> : <span className="tnum text-muted text-[13px]">{formatDate(j.followUpDate)}</span>}
                </td>
                <td className="px-4 py-3 text-muted text-[13px]">{j.resumeUsed || <span className="text-faint">—</span>}</td>
                <td className="px-4 py-3 tnum whitespace-nowrap">{j.salaryRange || <span className="text-faint">—</span>}</td>
                <td className="px-4 py-3"><PriorityMark priority={j.priority} /></td>
                <td className="pr-3">
                  {j.jobUrl && (
                    <a href={j.jobUrl} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="icon-btn" aria-label={`Open ${j.companyName} job post`}>
                      {isLinkedInUrl(j.jobUrl) ? <LinkedInLogo size={18} /> : <ExternalLink size={15} />}
                    </a>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
