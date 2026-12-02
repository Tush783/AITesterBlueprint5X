import { useEffect, useState } from 'react';
import { X, Pencil, Trash2, Archive, ArchiveRestore, ExternalLink, FileText, CalendarDays, Wallet, MapPin, BellRing, Check, Target } from 'lucide-react';
import { STATUSES, statusColor, PRIORITY_BY_ID, ROUNDS } from '../lib/constants';
import { formatDate, formatTimestamp, addDays, todayISO } from '../lib/dates';
import { Drawer, StatusPill, PriorityMark } from './ui';
import { ageText, FollowUpBadge } from './JobCard';
import { LinkedInLogo } from './LinkedInLogo';
import { HRContacts } from './HRContacts';
import { findPeopleUrl, isLinkedInUrl, jobLinkedInUrl } from '../lib/linkedin';

function Row({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-3 py-2.5">
      <Icon size={16} className="mt-0.5 shrink-0 text-faint" />
      <span className="w-24 shrink-0 text-[13px] text-muted">{label}</span>
      <div className="min-w-0 flex-1 text-[14px]">{children}</div>
    </div>
  );
}

export function JobDetail({ job, onClose, onUpdate, onEdit, onDelete, onMatch, jobs = [] }) {
  const [notes, setNotes] = useState(job?.notes ?? '');
  const [saved, setSaved] = useState(false);
  useEffect(() => { setNotes(job?.notes ?? ''); }, [job?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!job) return null;
  const currentIdx = STATUSES.findIndex((s) => s.id === job.status);

  const saveNotes = () => {
    if (notes.trim() === (job.notes ?? '').trim()) return;
    onUpdate(job.id, { notes: notes.trim() });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  const log = [...(job.activityLog ?? [])].reverse();

  return (
    <Drawer open={Boolean(job)} onClose={() => { saveNotes(); onClose(); }} label={`${job.companyName} details`}>
      <div style={{ '--c': statusColor(job.status) }} className="relative border-b border-line px-6 pt-5 pb-5">
        <div className="absolute inset-x-0 top-0 h-1 bg-[var(--c)]" />
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <StatusPill status={job.status} />
              {job.archived && <span className="rounded-full bg-sunken px-2 py-0.5 text-[12px] text-muted">Archived</span>}
            </div>
            <h2 className="display mt-2.5 text-[28px] font-semibold leading-tight break-words">{job.companyName}</h2>
            <p className="mt-0.5 text-[16px] text-muted">{job.role}</p>
          </div>
          <button className="icon-btn -mr-2" onClick={() => { saveNotes(); onClose(); }} aria-label="Close details"><X size={18} /></button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn btn-primary h-8" onClick={() => onEdit(job)}><Pencil size={14} /> Edit</button>
          {job.jobUrl && (
            <a className="btn btn-outline h-8" href={job.jobUrl} target="_blank" rel="noopener noreferrer">
              {isLinkedInUrl(job.jobUrl) ? <LinkedInLogo size={15} /> : <ExternalLink size={14} />} Job post
            </a>
          )}
          {onMatch && <button className="btn btn-outline h-8" onClick={() => onMatch(job)}><Target size={14} /> Match my resume</button>}
          <button className="btn btn-outline h-8" onClick={() => onUpdate(job.id, { archived: !job.archived })}>
            {job.archived ? <><ArchiveRestore size={14} /> Restore</> : <><Archive size={14} /> Archive</>}
          </button>
          <button className="btn btn-ghost h-8 hover:!text-danger" onClick={() => onDelete(job)}><Trash2 size={14} /> Delete</button>
        </div>
      </div>

      <div className="scroll-quiet flex-1 overflow-y-auto px-6 py-5 space-y-7">
        <section aria-label="Find on LinkedIn" className="-mt-1">
          <h3 className="mb-2 text-[13px] font-medium text-muted">On LinkedIn</h3>
          <div className="flex flex-wrap gap-2">
            <a className="btn btn-outline h-8" target="_blank" rel="noopener noreferrer"
              href={findPeopleUrl(job.companyName, 'recruiter')}><LinkedInLogo size={15} /> Find recruiters</a>
            <a className="btn btn-outline h-8" target="_blank" rel="noopener noreferrer"
              href={findPeopleUrl(job.companyName, 'hiring manager')}><LinkedInLogo size={15} /> Find hiring managers</a>
            <a className="btn btn-outline h-8" target="_blank" rel="noopener noreferrer" href={jobLinkedInUrl(job)}>
              <LinkedInLogo size={15} /> {isLinkedInUrl(job.jobUrl) ? 'Open this job' : 'Find this job'}</a>
          </div>
        </section>

        {job.status === 'interview' && (
          <section aria-label="Interview round">
            <h3 className="mb-2 text-[13px] font-medium text-muted">Interview round</h3>
            <select className="field" value={job.interviewRound ?? ''} onChange={(e) => onUpdate(job.id, { interviewRound: e.target.value })} aria-label="Interview round">
              <option value="">Not set</option>
              {ROUNDS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </section>
        )}

        <HRContacts job={job} jobs={jobs} onSave={(hrContacts) => onUpdate(job.id, { hrContacts })} />

        <section aria-label="Move to stage">
          <h3 className="text-[13px] font-medium text-muted mb-2">Stage</h3>
          <ol className="grid grid-cols-6 gap-1">
            {STATUSES.map((s, i) => {
              const on = s.id === job.status;
              const passed = job.status !== 'rejected' && s.id !== 'rejected' && i < currentIdx;
              return (
                <li key={s.id}>
                  <button onClick={() => !on && onUpdate(job.id, { status: s.id })} aria-current={on ? 'step' : undefined}
                    style={{ '--c': statusColor(s.id) }} title={on ? s.hint : `Move to ${s.label}`}
                    className="group w-full text-left">
                    <span className={`block h-1.5 rounded-full transition-colors ${on ? 'bg-[var(--c)]' : passed ? 'bg-[color-mix(in_oklab,var(--c)_45%,transparent)]' : 'bg-sunken group-hover:bg-[color-mix(in_oklab,var(--c)_35%,transparent)]'}`} />
                    <span className={`mt-1.5 block truncate text-[12px] ${on ? 'font-semibold text-ink' : 'text-faint group-hover:text-ink'}`}>{s.label}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>

        <section className="divide-y divide-line border-y border-line">
          <Row icon={CalendarDays} label={job.status === 'wishlist' ? 'Saved' : 'Applied'}>
            <span className="tnum">{formatDate(job.appliedDate, { year: true })}</span>
            <span className="text-faint"> ({ageText(job).replace(/^(Applied|Saved) /, '')})</span>
          </Row>
          <Row icon={BellRing} label="Follow up">
            <div className="flex flex-wrap items-center gap-2">
              {job.followUpDate ? <span className="tnum">{formatDate(job.followUpDate, { year: true })}</span> : <span className="text-faint">Not set</span>}
              <FollowUpBadge job={job} />
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {[['+3 days', 3], ['+1 week', 7]].map(([l, n]) => (
                <button key={l} onClick={() => onUpdate(job.id, { followUpDate: addDays(todayISO(), n) })}
                  className="rounded-md border border-line px-1.5 py-0.5 text-[12px] text-muted hover:text-ink">{l}</button>
              ))}
              {job.followUpDate && <button onClick={() => onUpdate(job.id, { followUpDate: '' })} className="rounded-md px-1.5 py-0.5 text-[12px] text-faint hover:text-ink">Mark done</button>}
            </div>
          </Row>
          <Row icon={FileText} label="Resume">{job.resumeUsed || <span className="text-faint">Not set</span>}</Row>
          <Row icon={Wallet} label="Salary"><span className="tnum">{job.salaryRange || <span className="text-faint">Not set</span>}</span></Row>
          {job.location && <Row icon={MapPin} label="Location">{job.location}</Row>}
          <Row icon={() => <span className="mt-1 w-4 shrink-0 flex justify-center"><PriorityMark priority={job.priority} /></span>} label="Priority">
            {PRIORITY_BY_ID[job.priority]?.label}
          </Row>
        </section>

        <section>
          <div className="mb-2 flex items-center justify-between">
            <label htmlFor="detail-notes" className="text-[13px] font-medium text-muted">Notes</label>
            <span className={`flex items-center gap-1 text-[12px] text-[var(--st-offer)] transition-opacity ${saved ? 'opacity-100' : 'opacity-0'}`}><Check size={12} /> Saved</span>
          </div>
          <textarea id="detail-notes" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={saveNotes}
            placeholder="Recruiter name, referral, prep notes… saves when you click away."
            className="field resize-y leading-relaxed" />
        </section>

        <section>
          <h3 className="mb-3 text-[13px] font-medium text-muted">Activity</h3>
          <ol className="relative space-y-3.5 before:absolute before:left-[5px] before:top-1.5 before:bottom-1.5 before:w-px before:bg-line">
            {log.map((e, i) => {
              const stage = e.to && statusColor(e.to);
              return (
                <li key={i} className="relative flex gap-3 pl-0">
                  <span className="relative z-10 mt-1 size-[11px] shrink-0 rounded-full border-2 border-surface"
                    style={{ background: stage || 'var(--line-strong)' }} />
                  <div className="min-w-0">
                    <p className="text-[14px] leading-snug">{e.detail}</p>
                    <p className="text-[12px] text-faint tnum">{formatTimestamp(e.timestamp)}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </Drawer>
  );
}
