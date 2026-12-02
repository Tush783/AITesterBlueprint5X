import { useMemo, useState } from 'react';
import { STATUSES, STATUS_BY_ID, RESPONSE_STAGES, statusColor } from '../lib/constants';
import { daysSince, weekStart, addDays, todayISO, formatDate, parseISO } from '../lib/dates';

const LABEL_TO_ID = Object.fromEntries(STATUSES.flatMap((s) => [[s.label.toLowerCase(), s.id], [s.id, s.id]]));

/** Every stage a job has ever been in, from its activity log plus its current stage. */
export function stagesReached(job) {
  const set = new Set([job.status]);
  for (const e of job.activityLog ?? []) {
    if (e.to && STATUS_BY_ID[e.to]) set.add(e.to);
    const m = /(?:moved to|changed to|added to) ([\w-]+)/i.exec(e.detail ?? '');
    if (m) {
      const id = LABEL_TO_ID[m[1].toLowerCase()] ?? (m[1].toLowerCase() === 'follow-up' ? 'followup' : null);
      if (id) set.add(id);
    }
  }
  if (job.status !== 'wishlist') set.add('applied');
  return set;
}

function firstResponseDays(job) {
  const hit = (job.activityLog ?? []).find((e) => {
    const m = /(?:moved to|changed to) ([\w-]+)/i.exec(e.detail ?? '');
    const id = e.to ?? (m && LABEL_TO_ID[m[1].toLowerCase()]);
    return RESPONSE_STAGES.has(id);
  });
  if (!hit || !job.appliedDate) return null;
  const d = Math.round((new Date(hit.timestamp) - parseISO(job.appliedDate)) / 86_400_000);
  return d >= 0 ? d : null;
}

export function computeStats(jobs) {
  const sentJobs = jobs.filter((j) => j.status !== 'wishlist');
  const reached = sentJobs.map(stagesReached);
  const responded = reached.filter((s) => [...s].some((x) => RESPONSE_STAGES.has(x))).length;
  const active = jobs.filter((j) => !j.archived && j.status !== 'rejected' && j.status !== 'wishlist').length;
  return {
    sent: sentJobs.length,
    active,
    responded,
    responseRate: sentJobs.length ? Math.round((responded / sentJobs.length) * 100) : 0,
    reached,
    sentJobs,
  };
}

function Tile({ value, label, sub }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow)]">
      <div className="display tnum text-[34px] font-semibold leading-none">{value}</div>
      <div className="mt-2 text-[14px] font-medium">{label}</div>
      {sub && <div className="mt-0.5 text-[13px] text-muted">{sub}</div>}
    </div>
  );
}

function Panel({ title, note, children, className = '' }) {
  return (
    <section className={`rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow)] ${className}`}>
      <h2 className="display text-[18px] font-semibold">{title}</h2>
      {note && <p className="mt-0.5 text-[13px] text-muted">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function Insights({ jobs }) {
  const [hoverWeek, setHoverWeek] = useState(null);

  const data = useMemo(() => {
    const s = computeStats(jobs);
    const count = (id) => s.reached.filter((r) => r.has(id)).length;
    const funnel = ['applied', 'followup', 'interview', 'offer'].map((id) => ({ id, n: count(id) }));

    const byResume = new Map();
    s.sentJobs.forEach((j, i) => {
      const k = j.resumeUsed || 'No resume set';
      const r = byResume.get(k) ?? { name: k, sent: 0, replies: 0 };
      r.sent++;
      if ([...s.reached[i]].some((x) => RESPONSE_STAGES.has(x))) r.replies++;
      byResume.set(k, r);
    });
    const resumes = [...byResume.values()].sort((a, b) => b.replies / b.sent - a.replies / a.sent || b.sent - a.sent);

    const thisWeek = weekStart(todayISO());
    const weeks = Array.from({ length: 10 }, (_, i) => ({ start: addDays(thisWeek, -7 * (9 - i)), n: 0 }));
    s.sentJobs.forEach((j) => {
      const w = weekStart(j.appliedDate);
      const slot = weeks.find((x) => x.start === w);
      if (slot) slot.n++;
    });

    const times = s.sentJobs.map(firstResponseDays).filter((d) => d !== null);
    const avgResponse = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null;
    const waiting = jobs.filter((j) => j.status === 'applied' && !j.archived && daysSince(j.appliedDate) >= 14).length;
    const offers = count('offer');
    return { ...s, funnel, resumes, weeks, avgResponse, waiting, offers };
  }, [jobs]);

  if (!data.sent) {
    return <p className="px-6 py-16 text-center text-muted">Insights appear once you've moved at least one job past Wishlist.</p>;
  }

  const maxWeek = Math.max(1, ...data.weeks.map((w) => w.n));

  return (
    <div className="px-4 sm:px-6 pb-10 space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Tile value={data.sent} label="Applications sent" sub={`${data.active} still in play`} />
        <Tile value={`${data.responseRate}%`} label="Response rate" sub={`${data.responded} reached an interview`} />
        <Tile value={data.avgResponse === null ? '—' : `${data.avgResponse}d`} label="Time to first interview" sub="Average from applying" />
        <Tile value={data.offers} label={data.offers === 1 ? 'Offer' : 'Offers'} sub={data.waiting ? `${data.waiting} waiting 2+ weeks for a reply` : 'Nothing stale'} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="How far applications get" note="Share of everything you've sent that reached each stage, ever.">
          <ul className="space-y-3">
            {data.funnel.map((f) => {
              const pct = data.sent ? Math.round((f.n / data.sent) * 100) : 0;
              return (
                <li key={f.id} className="grid grid-cols-[88px_1fr_76px] items-center gap-3 text-[14px]">
                  <span className="text-muted">{STATUS_BY_ID[f.id].label}</span>
                  <span className="relative h-6 rounded-md bg-sunken" title={`${f.n} of ${data.sent} (${pct}%)`}>
                    <span className="absolute inset-y-0 left-0 rounded-md transition-[width] duration-500" style={{ width: `${Math.max(pct, f.n ? 2 : 0)}%`, background: statusColor(f.id) }} />
                  </span>
                  <span className="tnum text-right"><b className="font-semibold">{f.n}</b> <span className="text-faint">{pct}%</span></span>
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel title="Which resume gets replies" note="Interviews or offers per application sent with each resume.">
          <ul className="space-y-3">
            {data.resumes.map((r) => {
              const pct = Math.round((r.replies / r.sent) * 100);
              return (
                <li key={r.name} className="text-[14px]">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className={`truncate ${r.name === 'No resume set' ? 'text-faint' : ''}`}>{r.name}</span>
                    <span className="tnum shrink-0 text-muted"><b className="font-semibold text-ink">{pct}%</b> ({r.replies} of {r.sent})</span>
                  </div>
                  <span className="mt-1.5 block h-2 rounded-full bg-sunken">
                    <span className="block h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${Math.max(pct, r.replies ? 2 : 0)}%` }} />
                  </span>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>

      <Panel title="Applications per week" note="Last 10 weeks, by date applied.">
        <div className="relative">
          <div className="flex h-40 items-end gap-2 border-b border-line" onMouseLeave={() => setHoverWeek(null)}>
            {data.weeks.map((w, i) => (
              <div key={w.start} className="group relative flex h-full flex-1 items-end justify-center"
                onMouseEnter={() => setHoverWeek(i)} onFocus={() => setHoverWeek(i)} tabIndex={0}
                aria-label={`Week of ${formatDate(w.start)}: ${w.n} applications`}>
                <span className={`w-full max-w-[44px] rounded-t-[4px] transition-[height,opacity] duration-500 ${hoverWeek === null || hoverWeek === i ? 'opacity-100' : 'opacity-50'}`}
                  style={{ height: `${(w.n / maxWeek) * 100}%`, minHeight: w.n ? 4 : 0, background: 'var(--accent)' }} />
                {hoverWeek === i && (
                  <span className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-[12px] text-paper shadow-[var(--shadow-lift)] z-10">
                    <b className="tnum">{w.n}</b> week of {formatDate(w.start)}
                  </span>
                )}
              </div>
            ))}
          </div>
          <div className="mt-1.5 flex gap-2 text-[11px] text-faint tnum">
            {data.weeks.map((w, i) => (
              <span key={w.start} className="flex-1 text-center">{i % 2 === 1 || i === 9 ? formatDate(w.start) : ''}</span>
            ))}
          </div>
        </div>
      </Panel>
    </div>
  );
}
