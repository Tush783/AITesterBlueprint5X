import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { STATUS_BY_ID, STATUSES } from './lib/constants';
import { addDays, daysUntil, formatDate, todayISO } from './lib/dates';
import { download, exportCSV, exportJSON, groupByStatus, isOpen, matchesQuery, parseImport, resumeNames, sortJobs } from './lib/jobs';
import { useJobs } from './hooks/useJobs';
import { usePref, useTheme } from './hooks/useTheme';
import { ConfirmDialog, useToast } from './components/ui';
import { Header, Pipeline, Attention, Toolbar } from './components/Chrome';
import { Board } from './components/Board';
import { ListView } from './components/ListView';
import { Insights, computeStats } from './components/Insights';
import { JobMatch } from './components/JobMatch';
import { CompanyHistory } from './components/CompanyHistory';
import { JobForm } from './components/JobForm';
import { JobDetail } from './components/JobDetail';
import { EmptyState, ShortcutsDialog, ImportDialog } from './components/Extras';

/** Follow-up filter: only jobs still in play count as overdue or due. */
function matchesFollow(j, f) {
  if (f === 'all') return true;
  if (f === 'none') return !j.followUpDate;
  if (!j.followUpDate || !isOpen(j)) return false;
  const n = daysUntil(j.followUpDate);
  if (f === 'overdue') return n < 0;
  if (f === 'today') return n === 0;
  if (f === 'week') return n >= 0 && n <= 7;
  if (f === 'later') return n > 7;
  return true;
}

export default function App() {
  const toast = useToast();
  const onError = useCallback((m) => toast(m, { tone: 'error' }), [toast]);
  const { jobs, ready, savedResumes, addJob, updateJob, removeJob, restoreJob, importJobs, loadSample, clearAll } = useJobs({ onError });
  const { theme, toggle: toggleTheme } = useTheme();

  const [view, setView] = usePref('view', 'board');
  const [matchSeed, setMatchSeed] = useState(null);
  const [sort, setSort] = usePref('sort', 'newest');
  const [query, setQuery] = useState('');
  const [priority, setPriority] = useState('all');
  const [resume, setResume] = useState('all');
  const [follow, setFollow] = useState('all');
  const [statusFilter, setStatusFilter] = useState(null);
  const [showArchived, setShowArchived] = useState(false);
  const [focusStatus, setFocusStatus] = useState(null);

  const [form, setForm] = useState({ open: false, initial: null });
  const [detailId, setDetailId] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [pendingImport, setPendingImport] = useState(null);
  const [help, setHelp] = useState(false);

  const searchRef = useRef(null);
  const fileRef = useRef(null);

  /* ---------- Derived data ---------- */

  const resumes = useMemo(() => resumeNames(jobs, savedResumes), [jobs, savedResumes]);
  const liveJobs = useMemo(() => jobs.filter((j) => !j.archived), [jobs]);
  const archivedCount = jobs.length - liveJobs.length;

  const counts = useMemo(() => {
    const c = Object.fromEntries(STATUSES.map((s) => [s.id, 0]));
    liveJobs.forEach((j) => { c[j.status] = (c[j.status] ?? 0) + 1; });
    return c;
  }, [liveJobs]);
  const stats = useMemo(() => computeStats(jobs), [jobs]);

  const attention = useMemo(() =>
    liveJobs.filter((j) => isOpen(j) && j.followUpDate && daysUntil(j.followUpDate) <= 3)
      .sort((a, b) => a.followUpDate.localeCompare(b.followUpDate)), [liveJobs]);

  const followCounts = useMemo(() => ({
    overdue: liveJobs.filter((j) => matchesFollow(j, 'overdue')).length,
    today: liveJobs.filter((j) => matchesFollow(j, 'today')).length,
    week: liveJobs.filter((j) => matchesFollow(j, 'week')).length,
  }), [liveJobs]);

  const filtered = useMemo(() => {
    const list = jobs.filter((j) =>
      (showArchived || !j.archived)
      && matchesQuery(j, query)
      && (priority === 'all' || j.priority === priority)
      && (resume === 'all' || (resume === '__none' ? !j.resumeUsed : j.resumeUsed === resume))
      && matchesFollow(j, follow)
      && (view === 'board' || !statusFilter || j.status === statusFilter));
    return sortJobs(list, sort);
  }, [jobs, showArchived, query, priority, resume, follow, statusFilter, sort, view]);

  const groups = useMemo(() => groupByStatus(filtered), [filtered]);
  const detailJob = detailId ? jobs.find((j) => j.id === detailId) : null;

  /* ---------- Actions ---------- */

  const openAdd = useCallback((status) => setForm({ open: true, initial: status ? { status } : null }), []);
  const openEdit = useCallback((job) => setForm({ open: true, initial: job }), []);
  const openDetail = useCallback((job) => setDetailId(job.id), []);
  const askDelete = useCallback((job) => setToDelete(job), []);

  const saveForm = (fields) => {
    if (form.initial?.id) {
      updateJob(form.initial.id, fields);
      toast(`Saved ${fields.companyName}`);
    } else {
      const job = addJob(fields);
      toast(`Added ${job.companyName} to ${STATUS_BY_ID[job.status].label}`, { action: { label: 'Open', onClick: () => setDetailId(job.id) } });
    }
    setForm({ open: false, initial: null });
  };

  const moveJob = useCallback((id, to, from) => {
    const job = jobs.find((j) => j.id === id);
    if (!job) return;
    const changes = { status: to };
    let extra = '';
    if (from === 'wishlist' && to === 'applied') {
      changes.appliedDate = todayISO();
      if (!job.followUpDate) {
        changes.followUpDate = addDays(todayISO(), 7);
        extra = ` Follow-up set for ${formatDate(changes.followUpDate)}.`;
      }
    }
    updateJob(id, changes);
    toast(`Moved ${job.companyName} to ${STATUS_BY_ID[to].label}.${extra}`, {
      action: { label: 'Undo', onClick: () => updateJob(id, { status: from, appliedDate: job.appliedDate, followUpDate: job.followUpDate }) },
    });
  }, [jobs, updateJob, toast]);

  const confirmDelete = () => {
    const job = removeJob(toDelete.id);
    if (detailId === toDelete.id) setDetailId(null);
    setToDelete(null);
    if (job) toast(`Deleted ${job.companyName}`, { action: { label: 'Undo', onClick: () => restoreJob(job) } });
  };

  const handleUpdate = useCallback((id, changes) => {
    updateJob(id, changes);
    if ('archived' in changes) toast(changes.archived ? 'Archived. Turn on Archived in the toolbar to see it.' : 'Restored from archive');
    if ('status' in changes) toast(`Moved to ${STATUS_BY_ID[changes.status].label}`);
  }, [updateJob, toast]);

  const stamp = () => todayISO();
  const doExportJSON = () => { download(`jobpilot-backup-${stamp()}.json`, exportJSON(jobs)); toast(`Backed up ${jobs.length} jobs`); };
  const doExportCSV = () => { download(`jobpilot-jobs-${stamp()}.csv`, exportCSV(jobs), 'text/csv'); toast(`Exported ${jobs.length} jobs as CSV`); };

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const { jobs: parsed, skipped } = parseImport(await file.text());
      if (!parsed.length) throw new Error('No jobs with a company and title were found in that file.');
      setPendingImport({ jobs: parsed, skipped, name: file.name });
    } catch (err) {
      toast(err.message, { tone: 'error' });
    }
  };

  const finishImport = async (mode) => {
    const { jobs: incoming } = pendingImport;
    setPendingImport(null);
    await importJobs(incoming, mode);
    toast(`${mode === 'replace' ? 'Replaced with' : 'Restored'} ${incoming.length} jobs`);
  };

  const pickStage = (id) => {
    if (view === 'board') setFocusStatus({ id, t: Date.now() });
    else setStatusFilter((s) => (s === id ? null : id));
  };

  /* ---------- Shortcuts ---------- */

  useEffect(() => {
    const onKey = (e) => {
      const t = e.target;
      const typing = t.closest?.('input, textarea, select, [contenteditable="true"]');
      if (typing || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('[aria-modal="true"]')) return;
      const k = e.key.toLowerCase();
      if (k === 'n') { e.preventDefault(); openAdd(); }
      else if (e.key === '/') { e.preventDefault(); searchRef.current?.focus(); }
      else if (k === 'b') setView('board');
      else if (k === 'l') setView('list');
      else if (k === 'i') setView('insights');
      else if (k === 'k') setView('match');
      else if (k === 'h') setView('history');
      else if (k === 't') toggleTheme();
      else if (e.key === '?') setHelp(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openAdd, setView, toggleTheme]);

  /* ---------- Render ---------- */

  const cardProps = useMemo(() => ({ onOpen: openDetail, onEdit: openEdit, onDelete: askDelete }), [openDetail, openEdit, askDelete]);
  const match = view === 'match';
  const history = view === 'history';
  const empty = ready && jobs.length === 0 && !match && !history;
  const matchJob = (j) => { setMatchSeed({ jobId: j.id, company: j.companyName, role: j.role, jd: j.jobDescription || '', t: Date.now() }); setDetailId(null); setView('match'); };

  return (
    <div className={`flex flex-col ${view === 'board' && !empty && !match && !history ? 'h-dvh min-h-[640px]' : 'min-h-dvh'}`}>
      <Header searchQuery={query.trim()} view={view} setView={setView} theme={theme} toggleTheme={toggleTheme}
        onAdd={openAdd} onExportJSON={doExportJSON} onExportCSV={doExportCSV}
        onImport={() => fileRef.current?.click()} onSample={async () => { await loadSample(); toast('Added 16 sample jobs. Delete them any time.'); }}
        onClear={() => setConfirmClear(true)} onHelp={() => setHelp(true)} hasJobs={jobs.length > 0} />

      <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={onFile} />

      {!ready && <div className="flex-1 grid place-items-center text-muted">Opening your tracker…</div>}

      {empty && (
        <EmptyState onAdd={openAdd} onImport={() => fileRef.current?.click()}
          onSample={async () => { await loadSample(); toast('Added 16 sample jobs. Delete them any time.'); }} />
      )}

      {ready && match && <JobMatch seed={matchSeed} onSaveJd={(id, jobDescription) => handleUpdate(id, { jobDescription })} />}

      {ready && history && <CompanyHistory jobs={jobs} onOpen={openDetail} />}

      {ready && !empty && !match && !history && (
        <main className="flex flex-1 min-h-0 flex-col">
          <Pipeline counts={counts} total={liveJobs.length} statusFilter={view === 'board' ? null : statusFilter} onPick={pickStage} stats={stats} />
          {view !== 'insights' && <Attention items={attention} onOpen={openDetail} />}
          {view !== 'insights' && (
            <Toolbar ref={searchRef} query={query} setQuery={setQuery} sort={sort} setSort={setSort}
              priority={priority} setPriority={setPriority} follow={follow} setFollow={setFollow} followCounts={followCounts} resume={resume} setResume={setResume} resumes={resumes}
              statusFilter={view === 'board' ? null : statusFilter} setStatusFilter={setStatusFilter}
              showArchived={showArchived} setShowArchived={setShowArchived} archivedCount={archivedCount}
              resultCount={filtered.length} showSort={view === 'board'} />
          )}
          {view === 'insights' && <div className="h-4" />}

          {view === 'board' && (
            <div className="flex-1 min-h-0">
              <Board groups={groups} query={query} onMove={moveJob} onAdd={openAdd} cardProps={cardProps} focusStatus={focusStatus} />
            </div>
          )}
          {view === 'list' && <ListView jobs={filtered} query={query} onOpen={openDetail} />}
          {view === 'insights' && <Insights jobs={jobs} />}
        </main>
      )}

      <JobForm open={form.open} initial={form.initial} resumes={resumes} jobs={jobs}
        onClose={() => setForm({ open: false, initial: null })} onSave={saveForm} />

      {detailJob && (
        <JobDetail job={detailJob} onClose={() => setDetailId(null)} onUpdate={handleUpdate} onEdit={openEdit} onDelete={askDelete} onMatch={matchJob} jobs={jobs} />
      )}

      <ConfirmDialog open={Boolean(toDelete)} title={`Delete ${toDelete?.companyName ?? ''}?`}
        body={`This removes "${toDelete?.role}" and its activity history from this browser. You can undo right after.`}
        confirmLabel="Delete job" onConfirm={confirmDelete} onCancel={() => setToDelete(null)} />

      <ConfirmDialog open={confirmClear} title={`Delete all ${jobs.length} jobs?`}
        body="Everything in this tracker will be removed from this browser. Back up as JSON first if you might want it again."
        confirmLabel="Delete everything" onCancel={() => setConfirmClear(false)}
        onConfirm={async () => { setConfirmClear(false); setDetailId(null); await clearAll(); toast('All jobs deleted'); }} />

      <ImportDialog pending={pendingImport} existing={jobs.length} onChoose={finishImport} onCancel={() => setPendingImport(null)} />
      <ShortcutsDialog open={help} onClose={() => setHelp(false)} />
    </div>
  );
}
