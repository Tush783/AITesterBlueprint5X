import { forwardRef } from 'react';
import {
  Plus, Sun, Moon, Search, X, Database, Download, Upload, FileSpreadsheet, Sparkles, Trash2,
  LayoutGrid, Rows3, ChartColumn, Keyboard, Archive, BellRing, ChevronDown, Bookmark, MessageSquare, Users, Target, History,
} from 'lucide-react';
import { STATUSES, PRIORITIES, SORTS, statusColor } from '../lib/constants';
import { daysUntil } from '../lib/dates';
import { Menu, MenuItem, MenuDivider, Kbd } from './ui';
import { LinkedInLogo } from './LinkedInLogo';
import { LINKEDIN_LINKS, searchJobsUrl } from '../lib/linkedin';

const VIEWS = [
  { id: 'board', label: 'Board', icon: LayoutGrid, key: 'B' },
  { id: 'list', label: 'List', icon: Rows3, key: 'L' },
  { id: 'insights', label: 'Insights', icon: ChartColumn, key: 'I' },
  { id: 'match', label: 'Job Match', icon: Target, key: 'K' },
  { id: 'history', label: 'Job History', icon: History, key: 'H' },
];

export function LogoMark({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className="shrink-0 drop-shadow-[0_4px_10px_rgb(91_92_240/0.45)]">
      <defs>
        <linearGradient id="jp-logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3f7be8" />
          <stop offset=".6" stopColor="#7b5cf0" />
          <stop offset="1" stopColor="#d4509b" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#jp-logo-g)" />
      <path d="M6.5 14.6 25.5 6.5 18.4 25.5 15 17.4Z" fill="#fff" />
      <path d="M15 17.4 25.5 6.5 17.2 19.6Z" fill="#7b5cf0" opacity=".28" />
    </svg>
  );
}

export function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark />
      <span className="display text-[23px] font-bold tracking-tight leading-none">Job<span className="jp-grad">Pilot</span></span>
      <span className="hidden xl:inline text-[13px] text-faint pl-1">Steer your job hunt</span>
    </div>
  );
}

export function Header({ searchQuery, view, setView, theme, toggleTheme, onAdd, onExportJSON, onExportCSV, onImport, onSample, onClear, onHelp, hasJobs }) {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-[color-mix(in_oklab,var(--paper)_88%,transparent)] backdrop-blur-md">
      <div className="flex h-15 items-center gap-3 sm:gap-5 px-4 sm:px-6">
        <Logo />
        <nav className="flex items-center rounded-xl bg-sunken p-1" aria-label="Views">
          {VIEWS.map((v) => {
            const Icon = v.icon;
            const on = view === v.id;
            return (
              <button key={v.id} onClick={() => setView(v.id)} aria-current={on ? 'page' : undefined}
                title={`${v.label} (${v.key})`}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 sm:px-3 h-8 text-[14px] font-medium transition-colors ${on ? 'bg-surface text-ink shadow-[var(--shadow)]' : 'text-muted hover:text-ink'}`}>
                <Icon size={15} />
                <span className="hidden sm:inline">{v.label}</span>
              </button>
            );
          })}
        </nav>
        <span className="flex-1" />
        <button className="icon-btn size-9 hidden md:inline-flex" onClick={onHelp} aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)"><Keyboard size={18} /></button>
        <button className="icon-btn size-9" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} title="Toggle theme (T)">
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <div className="flex items-stretch overflow-hidden rounded-lg border border-line bg-surface">
          <a href={searchQuery ? searchJobsUrl({ role: searchQuery }) : LINKEDIN_LINKS.jobs} target="_blank" rel="noopener noreferrer"
            title={searchQuery ? `Search LinkedIn jobs for "${searchQuery}"` : 'Open LinkedIn Jobs in a new tab'}
            className="inline-flex h-9 items-center gap-2 px-3 text-[14px] font-medium hover:bg-raised">
            <LinkedInLogo size={18} />
            <span className="hidden md:inline">{searchQuery ? 'Search LinkedIn' : 'LinkedIn'}</span>
          </a>
          <Menu label="More LinkedIn pages" trigger={(p) => (
            <button className="inline-flex h-9 w-8 items-center justify-center border-l border-line text-faint hover:bg-raised hover:text-ink" onClick={p.toggle} {...p}>
              <ChevronDown size={15} />
            </button>
          )}>
            <MenuItem href={LINKEDIN_LINKS.jobs} icon={() => <LinkedInLogo size={16} />} sub="Search and browse openings">LinkedIn Jobs</MenuItem>
            <MenuItem href={LINKEDIN_LINKS.tracker} icon={() => <Bookmark size={16} className="text-faint" />} sub="Saved and applied on LinkedIn">My jobs</MenuItem>
            <MenuItem href={LINKEDIN_LINKS.messaging} icon={() => <MessageSquare size={16} className="text-faint" />} sub="Reply to recruiters">Messaging</MenuItem>
            <MenuItem href={LINKEDIN_LINKS.network} icon={() => <Users size={16} className="text-faint" />} sub="Find referrals">My network</MenuItem>
          </Menu>
        </div>
        <Menu label="Data and backup" trigger={(p) => (
          <button className="btn btn-outline" onClick={p.toggle} {...p}><Database size={15} /><span className="hidden sm:inline">Data</span></button>
        )}>
          <MenuItem icon={Download} onClick={onExportJSON}>Back up as JSON</MenuItem>
          <MenuItem icon={FileSpreadsheet} onClick={onExportCSV}>Export as CSV</MenuItem>
          <MenuItem icon={Upload} onClick={onImport}>Restore from JSON…</MenuItem>
          <MenuDivider />
          <MenuItem icon={Sparkles} onClick={onSample}>Add sample jobs</MenuItem>
          {hasJobs && <MenuItem icon={Trash2} danger onClick={onClear}>Delete all jobs…</MenuItem>}
        </Menu>
        <button className="btn btn-primary" onClick={() => onAdd()} title="Add job (N)">
          <Plus size={16} strokeWidth={2.5} /><span className="hidden sm:inline">Add job</span>
        </button>
      </div>
    </header>
  );
}

/** The pipeline at a glance: proportional rail + per-stage counts that double as filters. */
export function Pipeline({ counts, total, statusFilter, onPick, stats }) {
  return (
    <section className="px-4 sm:px-6 pt-5 pb-1" aria-label="Pipeline overview">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
        <h1 className="display text-[28px] sm:text-[32px] font-semibold leading-none tnum">
          {stats.active} {stats.active === 1 ? 'application' : 'applications'} in play
        </h1>
        <p className="text-[14px] text-muted tnum">
          {stats.sent > 0 ? <>Heard back from <b className="font-semibold text-ink">{stats.responseRate}%</b> of {stats.sent} sent</> : 'Add your first application to see your pipeline'}
        </p>
      </div>

      <div className="mt-4 flex h-3 w-full gap-[3px] overflow-hidden rounded-full bg-sunken" role="img"
        aria-label={STATUSES.map((s) => `${s.label} ${counts[s.id]}`).join(', ')}>
        {total > 0 && STATUSES.map((s) => counts[s.id] > 0 && (
          <span key={s.id} className="h-full transition-[flex-grow] duration-500" style={{ flexGrow: counts[s.id], background: statusColor(s.id), opacity: statusFilter && statusFilter !== s.id ? 0.3 : 1 }} />
        ))}
      </div>

      <div className="mt-1 grid grid-cols-3 sm:grid-cols-6 gap-1">
        {STATUSES.map((s) => {
          const on = statusFilter === s.id;
          const dim = statusFilter && !on;
          return (
            <button key={s.id} onClick={() => onPick(s.id)} aria-pressed={on}
              style={{ '--c': statusColor(s.id) }}
              className={`group flex items-baseline gap-2 rounded-lg px-2 py-1.5 -mx-0 text-left transition-[background,opacity] hover:bg-raised ${on ? 'bg-raised ring-1 ring-[var(--c)]' : ''} ${dim ? 'opacity-45' : ''}`}>
              <span className="display tnum text-[28px] font-bold leading-none" style={{ color: 'var(--c)' }}>{counts[s.id]}</span>
              <span className="flex items-center gap-1.5 text-[13px] text-muted group-hover:text-ink">
                <span className="size-2 rounded-full bg-[var(--c)]" aria-hidden />{s.label}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function Attention({ items, onOpen }) {
  if (!items.length) return null;
  return (
    <div className="px-4 sm:px-6 pt-2">
      <div className="scroll-quiet flex items-center gap-2 overflow-x-auto pb-1">
        <span className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-medium text-muted pr-1">
          <BellRing size={14} /> Follow up
        </span>
        {items.map((j) => {
          const n = daysUntil(j.followUpDate);
          const tone = n < 0 ? 'var(--danger)' : n === 0 ? 'var(--st-followup)' : 'var(--muted)';
          return (
            <button key={j.id} onClick={() => onOpen(j)} style={{ '--t': tone }}
              className="inline-flex shrink-0 items-center gap-2 rounded-full border border-line bg-surface pl-2.5 pr-3 h-8 text-[13px] hover:border-line-strong">
              <span className="size-1.5 rounded-full bg-[var(--t)]" aria-hidden />
              <span className="font-semibold">{j.companyName}</span>
              <span className="tnum text-[var(--t)]">{n < 0 ? `${-n}d overdue` : n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n}d`}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export const Toolbar = forwardRef(function Toolbar(
  { query, setQuery, sort, setSort, priority, setPriority, follow, setFollow, followCounts, resume, setResume, resumes, statusFilter, setStatusFilter, showArchived, setShowArchived, archivedCount, resultCount, showSort },
  searchRef,
) {
  const active = [statusFilter, priority !== 'all', resume !== 'all', follow !== 'all', query].filter(Boolean).length;
  return (
    <div className="flex flex-wrap items-center gap-2 px-4 sm:px-6 py-3">
      <label className="relative flex-1 min-w-[220px] max-w-md">
        <span className="sr-only">Search jobs</span>
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
        <input ref={searchRef} value={query} onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Escape') { setQuery(''); e.currentTarget.blur(); } }}
          placeholder="Search company, role or notes" className="field h-9 pl-9 pr-14" />
        {query
          ? <button onClick={() => setQuery('')} className="icon-btn size-6 absolute right-2 top-1/2 -translate-y-1/2" aria-label="Clear search"><X size={14} /></button>
          : <span className="absolute right-2.5 top-1/2 -translate-y-1/2"><Kbd>/</Kbd></span>}
      </label>

      {showSort && (
        <select value={sort} onChange={(e) => setSort(e.target.value)} className="field h-9 w-auto" aria-label="Sort cards">
          {SORTS.map((s) => <option key={s.id} value={s.id}>Sort: {s.label}</option>)}
        </select>
      )}
      <select value={priority} onChange={(e) => setPriority(e.target.value)} className="field h-9 w-auto" aria-label="Filter by priority">
        <option value="all">Any priority</option>
        {PRIORITIES.slice().reverse().map((p) => <option key={p.id} value={p.id}>{p.label} priority</option>)}
      </select>
      <select value={follow} onChange={(e) => setFollow(e.target.value)} aria-label="Filter by follow-up"
        className={`field h-9 w-auto ${follow === 'overdue' ? '!border-danger' : ''}`}>
        <option value="all">Any follow-up</option>
        <option value="overdue">Overdue{followCounts ? ` (${followCounts.overdue})` : ''}</option>
        <option value="today">Due today{followCounts ? ` (${followCounts.today})` : ''}</option>
        <option value="week">Due in the next 7 days{followCounts ? ` (${followCounts.week})` : ''}</option>
        <option value="later">Due later</option>
        <option value="none">No follow-up set</option>
      </select>
      <select value={resume} onChange={(e) => setResume(e.target.value)} className="field h-9 w-auto max-w-[200px]" aria-label="Filter by resume">
        <option value="all">Any resume</option>
        {resumes.map((r) => <option key={r} value={r}>{r}</option>)}
        <option value="__none">No resume set</option>
      </select>
      <button onClick={() => setShowArchived((v) => !v)} aria-pressed={showArchived}
        className={`btn h-9 border ${showArchived ? 'border-ink bg-ink text-paper' : 'border-line bg-surface text-muted hover:text-ink'}`}>
        <Archive size={15} /> Archived <span className="tnum opacity-70">{archivedCount}</span>
      </button>
      {active > 0 && (
        <button className="btn btn-ghost h-9" onClick={() => { setQuery(''); setPriority('all'); setResume('all'); setFollow('all'); setStatusFilter(null); }}>
          <X size={14} /> Clear filters
          <span className="tnum text-faint">({resultCount} shown)</span>
        </button>
      )}
    </div>
  );
});
