import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Check, AlertTriangle } from 'lucide-react';
import { STATUS_BY_ID, PRIORITY_BY_ID, statusColor } from '../lib/constants';

/* ---------- Overlay: shared by Dialog and Drawer ---------- */

const overlayStack = [];

function useOverlay(open, onClose, panelRef) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement;
    const token = {};
    overlayStack.push(token);
    const onKey = (e) => {
      if (overlayStack.at(-1) !== token) return;
      if (e.key === 'Escape') { e.stopPropagation(); closeRef.current(); }
      if (e.key === 'Tab' && panelRef.current) {
        const f = panelRef.current.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey, true);
    const t = setTimeout(() => {
      const el = panelRef.current?.querySelector('[data-autofocus]') ?? panelRef.current?.querySelector('input, textarea, select, button');
      el?.focus();
    }, 20);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey, true);
      clearTimeout(t);
      overlayStack.splice(overlayStack.indexOf(token), 1);
      if (!overlayStack.length) document.body.style.overflow = '';
      prev?.focus?.();
    };
  }, [open, panelRef]);
}

export function Dialog({ open, onClose, title, description, children, footer, width = 'max-w-xl' }) {
  const ref = useRef(null);
  const titleId = useId();
  useOverlay(open, onClose, ref);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="fixed inset-0 bg-[#0b0f14]/45 backdrop-blur-[2px] anim-fade" onClick={onClose} />
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId}
        className={`relative w-full ${width} rounded-2xl bg-surface border border-line shadow-[var(--shadow-lift)] anim-pop`}>
        <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-3">
          <div>
            <h2 id={titleId} className="display text-[22px] font-semibold leading-tight">{title}</h2>
            {description && <p className="mt-1 text-[14px] text-muted">{description}</p>}
          </div>
          <button className="icon-btn -mr-2" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="px-6 pb-5">{children}</div>
        {footer && <div className="flex items-center justify-end gap-2 border-t border-line px-6 py-3.5 bg-raised rounded-b-2xl">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Drawer({ open, onClose, children, label }) {
  const ref = useRef(null);
  useOverlay(open, onClose, ref);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-40">
      <div className="absolute inset-0 bg-[#0b0f14]/30 anim-fade" onClick={onClose} />
      <aside ref={ref} role="dialog" aria-modal="true" aria-label={label}
        className="absolute right-0 top-0 h-full w-full max-w-[480px] bg-surface border-l border-line shadow-[var(--shadow-lift)] anim-slide flex flex-col">
        {children}
      </aside>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({ open, title, body, confirmLabel = 'Delete', onConfirm, onCancel }) {
  return (
    <Dialog open={open} onClose={onCancel} title={title} width="max-w-md"
      footer={<>
        <button className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button className="btn btn-danger" onClick={onConfirm} data-autofocus>{confirmLabel}</button>
      </>}>
      <p className="text-[15px] text-muted leading-relaxed">{body}</p>
    </Dialog>
  );
}

/* ---------- Menu ---------- */

export function Menu({ trigger, children, align = 'right', label }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', key); };
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      {trigger({ open, toggle: () => setOpen((o) => !o), 'aria-expanded': open, 'aria-haspopup': 'menu', 'aria-label': label })}
      {open && (
        <div role="menu" onClick={() => setOpen(false)}
          className={`absolute z-30 mt-1.5 min-w-[220px] rounded-xl border border-line bg-surface p-1.5 shadow-[var(--shadow-lift)] anim-pop ${align === 'right' ? 'right-0' : 'left-0'}`}>
          {children}
        </div>
      )}
    </div>
  );
}

export function MenuItem({ icon: Icon, children, onClick, danger, hint, href, sub }) {
  const cls = `flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[14px] hover:bg-raised ${danger ? 'text-danger' : 'text-ink'}`;
  const inner = (
    <>
      {Icon && (typeof Icon === 'function' && Icon.length === 0 ? <Icon /> : <Icon size={16} className={danger ? '' : 'text-faint'} />)}
      <span className="flex-1">
        {children}
        {sub && <span className="block text-[12px] text-faint">{sub}</span>}
      </span>
      {hint && <kbd className="text-[11px] text-faint">{hint}</kbd>}
    </>
  );
  return href
    ? <a role="menuitem" href={href} target="_blank" rel="noopener noreferrer" className={cls}>{inner}</a>
    : <button role="menuitem" onClick={onClick} className={cls}>{inner}</button>;
}

export const MenuDivider = () => <div className="my-1 h-px bg-line" />;

/* ---------- Small atoms ---------- */

export function StatusPill({ status, size = 'sm' }) {
  const s = STATUS_BY_ID[status];
  if (!s) return null;
  const Icon = s.icon;
  return (
    <span style={{ '--c': statusColor(status) }}
      className={`inline-flex items-center gap-1.5 rounded-full font-medium text-ink bg-[color-mix(in_oklab,var(--c)_14%,transparent)] ${size === 'sm' ? 'px-2 py-0.5 text-[12px]' : 'px-2.5 py-1 text-[13px]'}`}>
      <Icon size={size === 'sm' ? 12 : 14} style={{ color: 'var(--c)' }} strokeWidth={2.4} />
      {s.label}
    </span>
  );
}

/** Priority as a small 3-bar signal; label is in the tooltip and for screen readers. */
export function PriorityMark({ priority }) {
  const rank = PRIORITY_BY_ID[priority]?.rank ?? 2;
  const label = `${PRIORITY_BY_ID[priority]?.label ?? 'Medium'} priority`;
  return (
    <span className="inline-flex items-end gap-[2px] h-3" title={label} aria-label={label} role="img">
      {[1, 2, 3].map((i) => (
        <span key={i} className={`w-[3px] rounded-full ${i <= rank ? (rank === 3 ? 'bg-ink' : 'bg-muted') : 'bg-line-strong'}`} style={{ height: `${4 + i * 3}px` }} />
      ))}
    </span>
  );
}

export function Kbd({ children }) {
  return <kbd className="inline-flex min-w-5 h-5 items-center justify-center rounded border border-line bg-raised px-1 text-[11px] font-medium text-muted">{children}</kbd>;
}

/* ---------- Toasts ---------- */

const ToastCtx = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const toast = useCallback((message, opts = {}) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t.slice(-1), { id, message, ...opts }]);
    setTimeout(() => dismiss(id), opts.duration ?? (opts.action ? 6000 : 3200));
  }, [dismiss]);

  return (
    <ToastCtx.Provider value={toast}>
      {children}
      {createPortal(
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] flex flex-col items-center gap-2" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className="anim-toast flex items-center gap-3 rounded-xl bg-ink text-paper pl-3.5 pr-2 py-2 text-[14px] shadow-[var(--shadow-lift)]">
              {t.tone === 'error' ? <AlertTriangle size={16} className="text-[var(--st-rejected)]" /> : <Check size={16} className="opacity-70" />}
              <span>{t.message}</span>
              {t.action && (
                <button className="rounded-md px-2 py-1 font-semibold hover:bg-white/10 underline-offset-2 hover:underline"
                  onClick={() => { t.action.onClick(); dismiss(t.id); }}>{t.action.label}</button>
              )}
              <button className="rounded-md p-1 opacity-60 hover:opacity-100" onClick={() => dismiss(t.id)} aria-label="Dismiss"><X size={14} /></button>
            </div>
          ))}
        </div>,
        document.body,
      )}
    </ToastCtx.Provider>
  );
}

export const useToast = () => useContext(ToastCtx);
