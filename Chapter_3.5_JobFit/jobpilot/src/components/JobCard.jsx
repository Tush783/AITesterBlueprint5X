import { memo } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { ExternalLink, FileText, Pencil, Trash2, BellRing, MapPin, Users, Plus } from 'lucide-react';
import { STATUS_BY_ID, statusColor } from '../lib/constants';
import { daysSince, daysUntil, dueLabel } from '../lib/dates';
import { isOpen } from '../lib/jobs';
import { isLinkedInUrl, jobLinkedInUrl } from '../lib/linkedin';
import { LinkedInLogo } from './LinkedInLogo';

export function Highlight({ text, query }) {
  if (!query || !text) return text ?? null;
  const terms = query.trim().split(/\s+/).filter(Boolean).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!terms.length) return text;
  const parts = text.split(new RegExp(`(${terms.join('|')})`, 'ig'));
  return parts.map((p, i) => (i % 2 ? <mark key={i} className="rounded-[3px] bg-[color-mix(in_oklab,var(--st-followup)_35%,transparent)] text-inherit px-px">{p}</mark> : p));
}

export function ageText(job) {
  const n = daysSince(job.appliedDate);
  if (n === null) return '';
  if (job.status === 'wishlist') return n <= 0 ? 'Saved today' : `Saved ${n}d ago`;
  if (n <= 0) return 'Applied today';
  if (n === 1) return 'Applied yesterday';
  return `Applied ${n}d ago`;
}

export function FollowUpBadge({ job, compact }) {
  if (!job.followUpDate || !isOpen(job)) return null;
  const n = daysUntil(job.followUpDate);
  if (n > 3) return null;
  const tone = n < 0 ? 'var(--danger)' : n === 0 ? 'var(--st-followup)' : 'var(--muted)';
  return (
    <span style={{ '--t': tone }}
      className="inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-md px-1.5 py-0.5 text-[12px] font-medium tnum text-[var(--t)] bg-[color-mix(in_oklab,var(--t)_14%,transparent)]">
      <BellRing size={12} strokeWidth={2.4} />
      {compact ? (n < 0 ? `${-n}d late` : n === 0 ? 'Today' : `${n}d`) : dueLabel(job.followUpDate)}
    </span>
  );
}

/** Priority by weight, not colour, so it never competes with the stage colours. */
export function PriorityPill({ priority }) {
  const styles = {
    high: 'bg-ink text-paper',
    medium: 'border border-[color-mix(in_oklab,var(--ink)_35%,transparent)] text-ink',
    low: 'border border-line-strong text-faint',
  };
  const label = { high: 'High', medium: 'Medium', low: 'Low' }[priority] ?? 'Medium';
  return (
    <span title={`${label} priority`}
      className={`rounded-full px-2 py-px text-[11px] font-semibold leading-[18px] ${styles[priority] ?? styles.medium}`}>
      {label}
    </span>
  );
}

function CardBody({ job, query, onOpen, onEdit, onDelete, dragging, overlay }) {
  const age = daysSince(job.appliedDate);
  const quiet = job.status === 'applied' && age >= 14;
  const badge = Boolean(job.followUpDate && isOpen(job) && daysUntil(job.followUpDate) <= 3);
  const short = job.status === 'wishlist' ? ageText(job) : age <= 0 ? 'Today' : `${age}d ago`;
  const stage = STATUS_BY_ID[job.status];
  const StageIcon = stage?.icon;
  return (
    <div
      style={{
        '--c': statusColor(job.status),
        background: 'linear-gradient(180deg, color-mix(in oklab, var(--c) 15%, var(--surface)) 0%, color-mix(in oklab, var(--c) 6%, var(--surface)) 100%)',
        borderColor: 'color-mix(in oklab, var(--c) 42%, var(--line))',
        borderLeftColor: 'var(--c)',
      }}
      className={`group relative overflow-hidden rounded-xl border border-l-[4px] text-left transition-[box-shadow,opacity,transform]
        ${overlay ? 'shadow-[var(--shadow-lift)] rotate-[1.5deg] cursor-grabbing' : 'shadow-[var(--shadow)] hover:-translate-y-px hover:shadow-[0_10px_24px_-10px_color-mix(in_oklab,var(--c)_65%,transparent)] cursor-grab'}
        ${dragging ? 'opacity-35' : ''} ${job.archived ? 'opacity-60' : ''}`}
    >
      <div className="flex items-center gap-1.5 px-3 pt-2.5 text-[11.5px] font-semibold" style={{ color: 'var(--c)' }}>
        {StageIcon && <StageIcon size={12} strokeWidth={2.6} />}
        <span>{stage?.label}{job.status === 'interview' && job.interviewRound ? <span className="font-medium opacity-80">{` · ${job.interviewRound}`}</span> : null}</span>
        <span className="flex-1" />
        <PriorityPill priority={job.priority} />
      </div>

      <div className="px-3 pb-3 pt-1.5">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <button type="button" onClick={onOpen} className="block w-full text-left focus-visible:outline-offset-4">
              <span className="display block truncate text-[17px] font-semibold leading-snug"><Highlight text={job.companyName} query={query} /></span>
              <span className="mt-0.5 block text-[14px] leading-snug text-muted line-clamp-2"><Highlight text={job.role} query={query} /></span>
            </button>
          </div>
          {!overlay && (
            <div className="-mr-1 -mt-0.5 flex items-center opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity">
              <button className="icon-btn size-7" onClick={onEdit} aria-label={`Edit ${job.companyName}`} title="Edit"><Pencil size={14} /></button>
              <button className="icon-btn size-7 hover:!text-danger" onClick={onDelete} aria-label={`Delete ${job.companyName}`} title="Delete"><Trash2 size={14} /></button>
            </div>
          )}
        </div>

        {(job.resumeUsed || job.salaryRange || job.location) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[12px]">
            {job.resumeUsed && (
              <span className="inline-flex max-w-full items-center gap-1 rounded-md border border-[color-mix(in_oklab,var(--c)_25%,var(--line))] bg-surface/70 px-1.5 py-0.5 text-muted" title="Resume used">
                <FileText size={12} className="shrink-0" /><span className="truncate">{job.resumeUsed}</span>
              </span>
            )}
            {job.salaryRange && <span className="rounded-md bg-[color-mix(in_oklab,var(--c)_16%,transparent)] px-1.5 py-0.5 font-semibold text-ink tnum">{job.salaryRange}</span>}
            {job.location && !job.salaryRange && (
              <span className="inline-flex items-center gap-1 text-muted"><MapPin size={12} />{job.location}</span>
            )}
          </div>
        )}

        <div className="mt-2.5 flex flex-wrap items-center gap-x-1 gap-y-0.5 text-[12.5px]">
          <span className={`tnum whitespace-nowrap shrink-0 ${quiet ? 'text-[var(--st-followup)] font-medium' : 'text-muted'}`} title={quiet ? 'No reply for 2+ weeks. Consider a follow-up.' : ageText(job)}>
            {quiet ? (badge ? `${age}d, no reply` : `${age}d, no reply yet`) : badge ? short : ageText(job)}
          </span>
          <span className="ml-auto inline-flex items-center gap-1">
          <FollowUpBadge job={job} compact />
          <button type="button" onClick={(e) => { e.stopPropagation(); onOpen(); }}
            className={`inline-flex shrink-0 items-center gap-0.5 rounded-md px-1 h-7 text-[12px] hover:bg-raised ${(job.hrContacts ?? []).length ? 'text-muted hover:text-ink' : 'text-faint hover:text-ink'}`}
            aria-label={`HR contacts for ${job.companyName}: ${(job.hrContacts ?? []).length}. Open to add or edit`} title={(job.hrContacts ?? []).length ? `${job.hrContacts.length} HR contact${job.hrContacts.length > 1 ? 's' : ''}` : 'Add HR contact'}>
            <Users size={13} />{(job.hrContacts ?? []).length || <Plus size={11} />}
          </button>
          {job.jobUrl && !isLinkedInUrl(job.jobUrl) && (
            <a href={job.jobUrl} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}
              className="icon-btn size-7 hover:!text-[var(--c)]" aria-label={`Open ${job.companyName} job post`} title="Open job post"><ExternalLink size={14} /></a>
          )}
          <a href={jobLinkedInUrl(job)} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}
            className="icon-btn size-7 -mr-1 hover:!text-[var(--c)]" aria-label={`${isLinkedInUrl(job.jobUrl) ? 'Open' : 'Find'} ${job.role} at ${job.companyName} on LinkedIn`}
            title={isLinkedInUrl(job.jobUrl) ? 'Open this job on LinkedIn' : `Find "${job.role}" at ${job.companyName} on LinkedIn`}>
            <LinkedInLogo size={17} />
          </a>
          </span>
        </div>
      </div>
    </div>
  );
}

function JobCardImpl({ job, query, onOpen, onEdit, onDelete, justLanded }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: job.id, data: { status: job.status } });
  return (
    <li ref={setNodeRef} {...attributes} {...listeners}
      aria-roledescription="Draggable job card"
      aria-label={`${job.companyName}, ${job.role}. Press space to pick up and move.`}
      className={`list-none touch-manipulation rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-accent ${justLanded ? 'anim-land' : ''}`}
      style={{ '--c': statusColor(job.status) }}
      onKeyDown={(e) => {
        listeners?.onKeyDown?.(e);
        if (e.key === 'Enter' && e.target === e.currentTarget) onOpen(job);
      }}>
      <CardBody job={job} query={query} dragging={isDragging}
        onOpen={() => onOpen(job)} onEdit={() => onEdit(job)} onDelete={() => onDelete(job)} />
    </li>
  );
}

export const JobCard = memo(JobCardImpl);
export const JobCardOverlay = ({ job }) => <CardBody job={job} overlay />;
