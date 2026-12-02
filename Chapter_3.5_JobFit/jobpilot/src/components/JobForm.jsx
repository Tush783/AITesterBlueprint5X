import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Plus, Trash2 } from 'lucide-react';
import { STATUSES, PRIORITIES, ROUNDS, statusColor } from '../lib/constants';
import { EMPTY_JOB, isValidUrl, newContact, companyContacts, uid } from '../lib/jobs';
import { addDays, todayISO, formatDate } from '../lib/dates';
import { Dialog, Kbd } from './ui';
import { LinkedInLogo } from './LinkedInLogo';
import { searchJobsUrl, LINKEDIN_HOME } from '../lib/linkedin';

function Field({ label, required, error, hint, children, className = '', htmlFor }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 flex items-baseline gap-1 text-[13px] font-medium text-ink">
        {label}{required && <span className="text-danger" aria-hidden>*</span>}
        {hint && <span className="ml-auto font-normal text-faint">{hint}</span>}
      </label>
      {children}
      {error && (
        <p id={`${htmlFor}-err`} className="mt-1.5 flex items-center gap-1 text-[13px] text-danger"><AlertCircle size={13} />{error}</p>
      )}
    </div>
  );
}

export function JobForm({ open, initial, onClose, onSave, resumes, jobs }) {
  const editing = Boolean(initial?.id);
  const [v, setV] = useState(EMPTY_JOB);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (!open) return;
    setV({ ...EMPTY_JOB, appliedDate: todayISO(), ...initial, hrContacts: (initial?.hrContacts ?? []).map((c) => ({ ...c })) });
    setErrors({});
    setTouched(false);
  }, [open, initial]);

  const set = (k) => (e) => {
    const val = e?.target ? e.target.value : e;
    setV((prev) => ({ ...prev, [k]: val }));
    if (touched) setErrors((er) => ({ ...er, [k]: undefined }));
  };

  const validate = (x) => {
    const er = {};
    if (!x.companyName.trim()) er.companyName = 'Company name is required.';
    if (!x.role.trim()) er.role = 'Job title is required.';
    if (x.jobUrl && !isValidUrl(x.jobUrl.trim())) er.jobUrl = 'Enter a full link starting with https://';
    if (!x.appliedDate) er.appliedDate = 'Pick a date.';
    if ((x.hrContacts ?? []).some((c) => c.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim()))) er.hrContacts = 'One of the HR emails is not valid.';
    if (x.followUpDate && x.appliedDate && x.followUpDate < x.appliedDate) er.followUpDate = 'Follow-up should be after the applied date.';
    return er;
  };

  const duplicate = useMemo(() => {
    const c = v.companyName.trim().toLowerCase();
    const r = v.role.trim().toLowerCase();
    if (!c || !r) return null;
    return jobs.find((j) => j.id !== initial?.id && j.companyName.toLowerCase() === c && j.role.toLowerCase() === r);
  }, [v.companyName, v.role, jobs, initial]);

  const submit = (e) => {
    e?.preventDefault();
    setTouched(true);
    const er = validate(v);
    setErrors(er);
    if (Object.keys(er).length) {
      document.getElementById(`job-${Object.keys(er)[0]}`)?.focus();
      return;
    }
    const clean = Object.fromEntries(Object.entries(v).map(([k, val]) => [k, typeof val === 'string' ? val.trim() : val]));
    const { id, createdAt, updatedAt, activityLog, ...fields } = clean; // eslint-disable-line no-unused-vars
    fields.hrContacts = (v.hrContacts ?? []).map((c) => ({ ...c, name: c.name.trim(), email: c.email.trim(), phone: c.phone.trim() })).filter((c) => c.name || c.email || c.phone);
    onSave(fields);
  };

  const known = useMemo(() => companyContacts(jobs.filter((j) => j.id !== initial?.id), v.companyName)
    .filter((c) => !(v.hrContacts ?? []).some((x) => (x.email && x.email.toLowerCase() === c.email.toLowerCase()) || (!x.email && x.phone && x.phone === c.phone))),
  [jobs, initial, v.companyName, v.hrContacts]);

  const quickFollow = [
    ['In 3 days', 3], ['In 1 week', 7], ['In 2 weeks', 14],
  ];

  return (
    <Dialog open={open} onClose={onClose} width="max-w-2xl"
      title={editing ? `Edit ${initial.companyName}` : 'Add a job'}
      description={editing ? 'Changes save to this browser as soon as you click Save.' : 'Only company and title are required. Everything else can wait.'}
      footer={<>
        <span className="mr-auto hidden sm:flex items-center gap-1 text-[12px] text-faint"><Kbd>Ctrl</Kbd><Kbd>Enter</Kbd> to save</span>
        <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button type="submit" form="job-form" className="btn btn-primary">{editing ? 'Save changes' : 'Add job'}</button>
      </>}>
      <form id="job-form" onSubmit={submit} noValidate
        onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') submit(e); }}
        className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4">
        <Field label="Company" required error={errors.companyName} htmlFor="job-companyName">
          <input id="job-companyName" data-autofocus className="field" value={v.companyName} onChange={set('companyName')}
            placeholder="e.g. Freshworks" aria-invalid={!!errors.companyName} aria-describedby={errors.companyName ? 'job-companyName-err' : undefined} autoComplete="off" />
        </Field>
        <Field label="Job title" required error={errors.role} htmlFor="job-role">
          <input id="job-role" className="field" value={v.role} onChange={set('role')} placeholder="e.g. Senior SDET"
            aria-invalid={!!errors.role} aria-describedby={errors.role ? 'job-role-err' : undefined} autoComplete="off" />
        </Field>

        {duplicate && (
          <p className="sm:col-span-2 -mt-1 rounded-lg bg-[color-mix(in_oklab,var(--st-followup)_12%,transparent)] px-3 py-2 text-[13px] text-ink">
            You already track this role at {duplicate.companyName} (added {formatDate(duplicate.appliedDate)}). You can still save it.
          </p>
        )}

        <Field label="Job post link" error={errors.jobUrl} htmlFor="job-jobUrl" className="sm:col-span-2" hint={
          <a href={v.role.trim() || v.companyName.trim() ? searchJobsUrl({ role: v.role.trim(), company: v.companyName.trim() }) : LINKEDIN_HOME}
            target="_blank" rel="noopener noreferrer" tabIndex={-1}
            className="inline-flex items-center gap-1.5 font-medium text-accent hover:underline">
            <LinkedInLogo size={14} /> Find on LinkedIn
          </a>}>
          <input id="job-jobUrl" type="url" inputMode="url" className="field" value={v.jobUrl} onChange={set('jobUrl')}
            placeholder="https://www.linkedin.com/jobs/view/…" aria-invalid={!!errors.jobUrl} />
        </Field>

        <div className="sm:col-span-2">
          <span className="mb-1.5 block text-[13px] font-medium">Stage</span>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5" role="radiogroup" aria-label="Stage">
            {STATUSES.map((s) => {
              const on = v.status === s.id;
              const Icon = s.icon;
              return (
                <button key={s.id} type="button" role="radio" aria-checked={on} onClick={() => set('status')(s.id)}
                  style={{ '--c': statusColor(s.id) }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border h-9 text-[13px] font-medium transition-colors
                    ${on ? 'border-[var(--c)] bg-[color-mix(in_oklab,var(--c)_13%,transparent)] text-ink' : 'border-line text-muted hover:text-ink hover:border-line-strong'}`}>
                  <Icon size={13} style={{ color: on ? 'var(--c)' : undefined }} strokeWidth={2.4} />{s.label}
                </button>
              );
            })}
          </div>
        </div>

        <Field label="Resume used" htmlFor="job-resumeUsed" hint={resumes.length ? 'Pick or type a new one' : 'Type a name'}>
          <input id="job-resumeUsed" className="field" list="resume-options" value={v.resumeUsed} onChange={set('resumeUsed')} placeholder="e.g. SDET_Resume_v4" autoComplete="off" />
          <datalist id="resume-options">{resumes.map((r) => <option key={r} value={r} />)}</datalist>
          {resumes.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {resumes.slice(0, 5).map((r) => (
                <button key={r} type="button" onClick={() => set('resumeUsed')(r)}
                  className={`rounded-md border px-1.5 py-0.5 text-[12px] ${v.resumeUsed === r ? 'border-ink text-ink' : 'border-line text-muted hover:text-ink'}`}>{r}</button>
              ))}
            </div>
          )}
        </Field>

        {v.status === 'interview' && (
          <Field label="Interview round" htmlFor="job-interviewRound" hint="Which round are you in?">
            <select id="job-interviewRound" className="field" value={v.interviewRound ?? ''} onChange={set('interviewRound')}>
              <option value="">Not set</option>
              {ROUNDS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </Field>
        )}

        <Field label="Priority" htmlFor="job-priority">
          <div className="grid grid-cols-3 gap-1.5 rounded-lg" role="radiogroup" aria-label="Priority" id="job-priority">
            {PRIORITIES.map((p) => (
              <button key={p.id} type="button" role="radio" aria-checked={v.priority === p.id} onClick={() => set('priority')(p.id)}
                className={`h-9 rounded-lg border text-[13px] font-medium ${v.priority === p.id ? 'border-ink bg-ink text-paper' : 'border-line text-muted hover:text-ink'}`}>
                {p.label}
              </button>
            ))}
          </div>
        </Field>

        <Field label={v.status === 'wishlist' ? 'Date saved' : 'Date applied'} required error={errors.appliedDate} htmlFor="job-appliedDate">
          <input id="job-appliedDate" type="date" className="field tnum" value={v.appliedDate} max={addDays(todayISO(), 30)} onChange={set('appliedDate')} aria-invalid={!!errors.appliedDate} />
        </Field>

        <Field label="Follow up on" error={errors.followUpDate} htmlFor="job-followUpDate">
          <input id="job-followUpDate" type="date" className="field tnum" value={v.followUpDate} onChange={set('followUpDate')} aria-invalid={!!errors.followUpDate} />
          <div className="mt-2 flex flex-wrap gap-1">
            {quickFollow.map(([l, n]) => (
              <button key={l} type="button" onClick={() => set('followUpDate')(addDays(todayISO(), n))}
                className="rounded-md border border-line px-1.5 py-0.5 text-[12px] text-muted hover:text-ink">{l}</button>
            ))}
            {v.followUpDate && <button type="button" onClick={() => set('followUpDate')('')} className="rounded-md px-1.5 py-0.5 text-[12px] text-faint hover:text-ink">Clear</button>}
          </div>
        </Field>

        <Field label="Salary range" htmlFor="job-salaryRange" hint="Optional">
          <input id="job-salaryRange" className="field tnum" value={v.salaryRange} onChange={set('salaryRange')} placeholder="₹25–30 LPA or $150–180K" />
        </Field>
        <Field label="Location" htmlFor="job-location" hint="Optional">
          <input id="job-location" className="field" value={v.location} onChange={set('location')} placeholder="Bengaluru (hybrid)" />
        </Field>

        <Field label="HR contacts" error={errors.hrContacts} htmlFor="job-hrContacts" className="sm:col-span-2" hint="Everyone you spoke to here. Saved by company, so you can reuse them later">
          <div id="job-hrContacts" className="space-y-2">
            {(v.hrContacts ?? []).map((c, i) => {
              const upd = (k) => (e) => set('hrContacts')((v.hrContacts ?? []).map((x, n) => (n === i ? { ...x, [k]: e.target.value } : x)));
              return (
                <div key={c.id} className="grid grid-cols-[1fr_auto] gap-2 rounded-lg border border-line p-2 sm:grid-cols-[1fr_1.3fr_1fr_auto]">
                  <input className="field" aria-label={`HR name ${i + 1}`} placeholder="Name" value={c.name} onChange={upd('name')} />
                  <input className="field" aria-label={`HR email ${i + 1}`} type="email" placeholder="Email" value={c.email} onChange={upd('email')} />
                  <input className="field" aria-label={`HR phone ${i + 1}`} type="tel" placeholder="Phone" value={c.phone} onChange={upd('phone')} />
                  <button type="button" className="icon-btn size-9 hover:!text-danger" aria-label={`Remove contact ${i + 1}`}
                    onClick={() => set('hrContacts')((v.hrContacts ?? []).filter((_, n) => n !== i))}><Trash2 size={15} /></button>
                </div>
              );
            })}
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="btn btn-outline h-8" onClick={() => set('hrContacts')([...(v.hrContacts ?? []), newContact()])}><Plus size={14} />Add contact</button>
              {known.map((c) => (
                <button key={c.id} type="button" className="btn btn-ghost h-8 border border-dashed border-line-strong" title={`${c.email} ${c.phone}`}
                  onClick={() => set('hrContacts')([...(v.hrContacts ?? []), { ...c, id: uid() }])}>
                  Reuse {c.name || c.email || c.phone}
                </button>
              ))}
            </div>
          </div>
        </Field>
        {v.status === 'rejected' && (
          <Field label="Rejected on" htmlFor="job-rejectedDate" hint="Blank means today">
            <input id="job-rejectedDate" type="date" className="field" value={v.rejectedDate ?? ''} onChange={set('rejectedDate')} />
          </Field>
        )}

        <Field label="Notes" htmlFor="job-notes" className="sm:col-span-2" hint="Recruiter, referral, interview prep">
          <textarea id="job-notes" rows={3} className="field resize-y leading-relaxed" value={v.notes} onChange={set('notes')}
            placeholder="Referral from Kiran. Recruiter: Ananya, ananya@company.com" />
        </Field>

        <Field label="Job description" htmlFor="job-jobDescription" className="sm:col-span-2" hint="Optional. Used by Job Match">
          <textarea id="job-jobDescription" rows={4} className="field resize-y leading-relaxed" value={v.jobDescription ?? ''} onChange={set('jobDescription')} placeholder="Paste the job description here" />
        </Field>
      </form>
    </Dialog>
  );
}
