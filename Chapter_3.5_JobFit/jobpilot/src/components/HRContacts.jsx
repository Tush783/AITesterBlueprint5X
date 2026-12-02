import { useMemo, useState } from 'react';
import { Mail, Phone, Pencil, Trash2, Plus, Check, X, Copy, UserPlus } from 'lucide-react';
import { newContact, companyContacts, uid } from '../lib/jobs';
import { useToast } from './ui';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Add, edit and remove HR contacts for one job. Saves straight away. */
export function HRContacts({ job, jobs, onSave }) {
  const toast = useToast();
  const list = job.hrContacts ?? [];
  const [draft, setDraft] = useState(null); // { id, name, email, phone, isNew }
  const [err, setErr] = useState('');

  const suggestions = useMemo(
    () => companyContacts(jobs.filter((j) => j.id !== job.id), job.companyName)
      .filter((c) => !list.some((x) => (x.email && x.email.toLowerCase() === c.email.toLowerCase()) || (!x.email && x.phone && x.phone === c.phone))),
    [jobs, job.id, job.companyName, list],
  );

  const start = (c) => { setErr(''); setDraft(c ? { ...c, isNew: false } : { ...newContact(), isNew: true }); };
  const commit = () => {
    const c = { id: draft.id, name: draft.name.trim(), email: draft.email.trim(), phone: draft.phone.trim() };
    if (!c.name && !c.email && !c.phone) { setErr('Add a name, email or phone.'); return; }
    if (c.email && !EMAIL.test(c.email)) { setErr('Enter a valid email address.'); return; }
    onSave(draft.isNew ? [...list, c] : list.map((x) => (x.id === c.id ? c : x)));
    setDraft(null);
    toast(draft.isNew ? 'HR contact added' : 'HR contact updated');
  };
  const remove = (c) => {
    onSave(list.filter((x) => x.id !== c.id));
    toast(`Removed ${c.name || c.email || c.phone}`, { action: { label: 'Undo', onClick: () => onSave(list) } });
  };
  const copy = async (t) => { try { await navigator.clipboard.writeText(t); toast('Copied'); } catch { toast('Copy is blocked here. Select the text instead.'); } };
  const set = (k) => (e) => setDraft((d) => ({ ...d, [k]: e.target.value }));
  const onKey = (e) => { if (e.key === 'Enter') { e.preventDefault(); commit(); } };

  return (
    <section aria-label="HR contacts">
      <div className="mb-2 flex items-center">
        <h3 className="flex-1 text-[13px] font-medium text-muted">HR contacts {list.length > 0 && <span className="tnum text-faint">({list.length})</span>}</h3>
        {!draft && <button className="btn btn-outline h-8" onClick={() => start()}><Plus size={14} />Add contact</button>}
      </div>

      {list.length === 0 && !draft && <p className="rounded-lg border border-dashed border-line px-3 py-3 text-[13px] text-muted">No contacts yet. Add the recruiters and HR people you speak to at {job.companyName}. You can add more at any time.</p>}

      <ul className="space-y-2">
        {list.map((c) => (draft && !draft.isNew && draft.id === c.id ? null : (
          <li key={c.id} className="group rounded-lg border border-line bg-surface px-3 py-2.5">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1 text-[14px]">
                {c.name && <span className="block font-medium text-ink">{c.name}</span>}
                {c.email && <a className="flex items-center gap-1.5 break-all underline decoration-line-strong hover:text-[var(--accent)]" href={`mailto:${c.email}`}><Mail size={13} className="shrink-0 text-faint" />{c.email}</a>}
                {c.phone && <a className="tnum flex items-center gap-1.5 underline decoration-line-strong hover:text-[var(--accent)]" href={`tel:${c.phone.replace(/[^\d+]/g, '')}`}><Phone size={13} className="shrink-0 text-faint" />{c.phone}</a>}
              </div>
              {c.email && <button className="icon-btn size-7" onClick={() => copy(c.email)} aria-label={`Copy ${c.email}`}><Copy size={13} /></button>}
              <button className="icon-btn size-7" onClick={() => start(c)} aria-label={`Edit ${c.name || c.email || 'contact'}`}><Pencil size={13} /></button>
              <button className="icon-btn size-7 hover:!text-danger" onClick={() => remove(c)} aria-label={`Remove ${c.name || c.email || 'contact'}`}><Trash2 size={13} /></button>
            </div>
          </li>
        )))}
      </ul>

      {draft && (
        <div className="mt-2 space-y-2 rounded-lg border border-[var(--accent)] bg-surface p-3" onKeyDown={onKey}>
          <input className="field" autoFocus aria-label="HR name" placeholder="Name" value={draft.name} onChange={set('name')} />
          <input className="field" type="email" aria-label="HR email" placeholder="Email" value={draft.email} onChange={set('email')} aria-invalid={Boolean(err)} />
          <input className="field" type="tel" aria-label="HR phone" placeholder="Phone" value={draft.phone} onChange={set('phone')} />
          {err && <p className="text-[12.5px] text-danger" role="alert">{err}</p>}
          <div className="flex justify-end gap-2">
            <button className="btn btn-ghost h-8" onClick={() => setDraft(null)}><X size={14} />Cancel</button>
            <button className="btn btn-primary h-8" onClick={commit}><Check size={14} />{draft.isNew ? 'Save contact' : 'Save changes'}</button>
          </div>
        </div>
      )}

      {!draft && suggestions.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="text-[12.5px] text-faint">Saved for {job.companyName}:</span>
          {suggestions.map((c) => (
            <button key={c.id} className="btn btn-ghost h-8 border border-dashed border-line-strong" title={`${c.email} ${c.phone}`} onClick={() => onSave([...list, { ...c, id: uid() }])}>
              <UserPlus size={13} />Add {c.name || c.email || c.phone}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
