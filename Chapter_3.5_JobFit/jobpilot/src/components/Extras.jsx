import { Plus, Sparkles, Upload, ShieldCheck } from 'lucide-react';

import { Dialog, Kbd } from './ui';
import { LogoMark } from './Chrome';

export function EmptyState({ onAdd, onSample, onImport }) {
  return (
    <div className="mx-auto max-w-2xl px-6 py-14 sm:py-20 text-center">
      <div className="mx-auto mb-7 w-fit"><LogoMark size={72} /></div>
      <h1 className="display text-[34px] sm:text-[40px] font-semibold leading-[1.05]">Steer your job hunt.</h1>
      <p className="mx-auto mt-4 max-w-md text-[16px] leading-relaxed text-muted">
        Track where each job stands, which resume you sent, and who to follow up with. Everything is stored in this browser, nothing is uploaded.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-2">
        <button className="btn btn-primary h-10 px-4" onClick={() => onAdd()}><Plus size={16} strokeWidth={2.5} /> Add your first job</button>
        <button className="btn btn-outline h-10 px-4" onClick={onSample}><Sparkles size={16} /> Try with sample jobs</button>
        <button className="btn btn-ghost h-10 px-4" onClick={onImport}><Upload size={16} /> Restore a backup</button>
      </div>
      <p className="mt-8 inline-flex items-center gap-1.5 text-[13px] text-faint"><ShieldCheck size={14} /> Saved locally with IndexedDB. Back up any time from the Data menu.</p>
    </div>
  );
}

const SHORTCUTS = [
  ['N', 'Add a job'],
  ['/', 'Search'],
  ['B', 'Board view'],
  ['L', 'List view'],
  ['I', 'Insights'],
  ['K', 'Job Match'],
  ['H', 'Job History'],
  ['T', 'Light or dark theme'],
  ['Space', 'Pick up a focused card, arrows to move, Space to drop'],
  ['Enter', 'Open a focused card'],
  ['Ctrl Enter', 'Save the job form'],
  ['Esc', 'Close or clear search'],
];

export function ShortcutsDialog({ open, onClose }) {
  return (
    <Dialog open={open} onClose={onClose} title="Keyboard shortcuts" width="max-w-md">
      <dl className="divide-y divide-line">
        {SHORTCUTS.map(([k, d]) => (
          <div key={k} className="flex items-center justify-between gap-4 py-2.5 text-[14px]">
            <dt className="text-muted">{d}</dt>
            <dd className="flex shrink-0 gap-1">{k.split(' ').map((x) => <Kbd key={x}>{x}</Kbd>)}</dd>
          </div>
        ))}
      </dl>
    </Dialog>
  );
}

export function ImportDialog({ pending, existing, onChoose, onCancel }) {
  return (
    <Dialog open={Boolean(pending)} onClose={onCancel} title="Restore from backup" width="max-w-md"
      description={pending ? `Found ${pending.jobs.length} job${pending.jobs.length === 1 ? '' : 's'} in ${pending.name}${pending.skipped ? `. ${pending.skipped} entries were skipped because they had no company or title.` : '.'}` : ''}
      footer={<>
        <button className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        {existing > 0 && <button className="btn btn-outline" onClick={() => onChoose('replace')}>Replace all {existing}</button>}
        <button className="btn btn-primary" data-autofocus onClick={() => onChoose('merge')}>{existing > 0 ? 'Add to my jobs' : 'Restore'}</button>
      </>}>
      {existing > 0 && (
        <p className="text-[14px] leading-relaxed text-muted">
          <b className="font-semibold text-ink">Add to my jobs</b> keeps your current {existing} and updates any with the same ID.{' '}
          <b className="font-semibold text-ink">Replace all</b> deletes your current jobs first.
        </p>
      )}
    </Dialog>
  );
}
