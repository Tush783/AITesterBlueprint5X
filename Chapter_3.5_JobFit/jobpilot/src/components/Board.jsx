import { useMemo, useState, useEffect, useRef } from 'react';
import {
  DndContext, DragOverlay, PointerSensor, KeyboardSensor, TouchSensor,
  useDroppable, useSensor, useSensors, closestCorners,
} from '@dnd-kit/core';
import { Plus } from 'lucide-react';
import { STATUSES, STATUS_BY_ID, statusColor } from '../lib/constants';
import { JobCard, JobCardOverlay } from './JobCard';

function Column({ status, jobs, query, isOver, onAdd, cardProps, landedId, register }) {
  const { setNodeRef } = useDroppable({ id: status.id });
  const Icon = status.icon;
  return (
    <section ref={(el) => { setNodeRef(el); register(status.id, el); }} aria-label={`${status.label} column`}
      style={{
        '--c': statusColor(status.id),
        borderColor: `color-mix(in oklab, var(--c) ${isOver ? 80 : 32}%, var(--line))`,
        background: `linear-gradient(180deg, color-mix(in oklab, var(--c) ${isOver ? 26 : 17}%, var(--surface)) 0%, color-mix(in oklab, var(--c) ${isOver ? 12 : 6}%, var(--paper)) 230px, color-mix(in oklab, var(--c) 3%, var(--paper)) 100%)`,
        boxShadow: isOver ? '0 0 0 3px color-mix(in oklab, var(--c) 28%, transparent)' : undefined,
      }}
      className="relative snap-start shrink-0 w-[288px] lg:w-auto lg:flex-1 lg:min-w-[208px] flex flex-col min-h-0 rounded-2xl border transition-[border-color,box-shadow]">
      <span aria-hidden className="absolute inset-x-4 top-0 h-[4px] rounded-b-full bg-[var(--c)] shadow-[0_2px_14px_color-mix(in_oklab,var(--c)_70%,transparent)]" />
      <header className="flex items-center gap-2.5 px-3.5 pt-4 pb-3">
        <span className="grid size-7 place-items-center rounded-lg bg-[var(--c)] text-white shadow-[0_4px_10px_-3px_color-mix(in_oklab,var(--c)_70%,transparent)]">
          <Icon size={15} strokeWidth={2.5} />
        </span>
        <h2 className="display text-[17px] font-bold" title={status.hint}>{status.label}</h2>
        <span className="tnum rounded-full border px-2 text-[12.5px] font-bold leading-5 text-ink"
          style={{ background: 'color-mix(in oklab, var(--c) 24%, transparent)', borderColor: 'color-mix(in oklab, var(--c) 45%, transparent)' }}
          aria-label={`${jobs.length} jobs`}>{jobs.length}</span>
        <span className="flex-1" />
        <button className="icon-btn size-7 hover:!text-[var(--c)]" onClick={() => onAdd(status.id)} aria-label={`Add job to ${status.label}`} title={`Add to ${status.label}`}>
          <Plus size={17} />
        </button>
      </header>
      <ul className="scroll-quiet flex-1 min-h-0 overflow-y-auto px-2.5 pb-3 space-y-2.5">
        {jobs.map((job) => (
          <JobCard key={job.id} job={job} query={query} justLanded={landedId === job.id} {...cardProps} />
        ))}
        {jobs.length === 0 && (
          <li className={`list-none grid place-items-center rounded-xl border border-dashed px-4 py-8 text-center text-[13px] transition-colors ${isOver ? 'text-ink' : 'text-muted'}`}
            style={{ borderColor: 'color-mix(in oklab, var(--c) 45%, var(--line-strong))' }}>
            {query ? 'No matches here' : isOver ? `Drop to move to ${status.label}` : status.hint}
          </li>
        )}
      </ul>
    </section>
  );
}

function Burst({ x, y }) {
  const pieces = useMemo(() => Array.from({ length: 22 }, (_, i) => {
    const a = (i / 22) * Math.PI * 2 + Math.random() * 0.3;
    const r = 60 + Math.random() * 70;
    return {
      dx: `${Math.cos(a) * r}px`, dy: `${Math.sin(a) * r - 30}px`, r: `${Math.random() * 540 - 270}deg`,
      c: ['var(--st-offer)', 'var(--st-followup)', 'var(--st-wishlist)', 'var(--st-applied)', 'var(--st-interview)'][i % 5],
      w: 5 + Math.random() * 4,
    };
  }), []);
  return (
    <div className="pointer-events-none fixed z-[70]" style={{ left: x, top: y }} aria-hidden>
      {pieces.map((p, i) => (
        <span key={i} className="absolute block rounded-[2px]"
          style={{ width: p.w, height: p.w * 0.6, background: p.c, '--dx': p.dx, '--dy': p.dy, '--r': p.r, animation: 'confetti .9s cubic-bezier(.15,.7,.3,1) forwards' }} />
      ))}
    </div>
  );
}

export function Board({ groups, query, onMove, onAdd, cardProps, focusStatus }) {
  const [activeId, setActiveId] = useState(null);
  const [overId, setOverId] = useState(null);
  const [landedId, setLandedId] = useState(null);
  const [burst, setBurst] = useState(null);
  const cols = useRef({});
  const scroller = useRef(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] } }),
  );

  const all = useMemo(() => Object.values(groups).flat(), [groups]);
  const active = activeId ? all.find((j) => j.id === activeId) : null;

  useEffect(() => {
    if (!focusStatus) return;
    const el = cols.current[focusStatus.id];
    el?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [focusStatus]);

  const handleEnd = ({ active: a, over }) => {
    setActiveId(null);
    setOverId(null);
    if (!over) return;
    const from = a.data.current?.status;
    const to = over.id;
    if (!STATUS_BY_ID[to] || from === to) return;
    onMove(a.id, to, from);
    setLandedId(a.id);
    setTimeout(() => setLandedId(null), 800);
    if (to === 'offer') {
      const r = cols.current.offer?.getBoundingClientRect();
      if (r) {
        setBurst({ x: r.left + r.width / 2, y: r.top + 90, k: Date.now() });
        setTimeout(() => setBurst(null), 1000);
      }
    }
  };

  const announcements = {
    onDragStart: ({ active: a }) => `Picked up ${all.find((j) => j.id === a.id)?.companyName}.`,
    onDragOver: ({ over }) => (over ? `Over ${STATUS_BY_ID[over.id]?.label}.` : 'Not over a column.'),
    onDragEnd: ({ over }) => (over ? `Moved to ${STATUS_BY_ID[over.id]?.label}.` : 'Dropped.'),
    onDragCancel: () => 'Move cancelled.',
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCorners} accessibility={{ announcements }}
      onDragStart={({ active: a }) => setActiveId(a.id)}
      onDragOver={({ over }) => setOverId(over?.id ?? null)}
      onDragEnd={handleEnd}
      onDragCancel={() => { setActiveId(null); setOverId(null); }}>
      <div ref={scroller} className="scroll-quiet h-full flex gap-2.5 overflow-x-auto snap-x snap-mandatory lg:snap-none scroll-px-4 sm:scroll-px-6 px-4 sm:px-6 pb-4">
        {STATUSES.map((s) => (
          <Column key={s.id} status={s} jobs={groups[s.id] ?? []} query={query}
            isOver={overId === s.id && active?.status !== s.id}
            onAdd={onAdd} cardProps={cardProps} landedId={landedId}
            register={(id, el) => { cols.current[id] = el; }} />
        ))}
      </div>
      <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)' }}>
        {active ? <div className="w-[276px]"><JobCardOverlay job={active} /></div> : null}
      </DragOverlay>
      {burst && <Burst key={burst.k} x={burst.x} y={burst.y} />}
    </DndContext>
  );
}
