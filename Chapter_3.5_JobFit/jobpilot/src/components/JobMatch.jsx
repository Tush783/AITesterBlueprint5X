import { useEffect, useMemo, useRef, useState } from 'react';
import { Target, Upload, Wand2, Trash2, Check, AlertTriangle, Save } from 'lucide-react';
import { getMeta, setMeta } from '../lib/db';
import { analyse, healthCheck } from '../lib/match';
import { SAMPLE_RESUME, SAMPLE_JD } from '../lib/matchSample';
import { useToast } from './ui';

async function readDocx(file) {
  const mammoth = (await import('mammoth/mammoth.browser')).default;
  const { value } = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
  const doc = new DOMParser().parseFromString(value, 'text/html');
  const lines = [];
  for (const el of doc.body.children) {
    if (/^(UL|OL)$/.test(el.tagName)) el.querySelectorAll('li').forEach((li) => lines.push(`- ${li.textContent.trim()}`));
    else if (el.tagName === 'TABLE') el.querySelectorAll('tr').forEach((tr) => lines.push([...tr.cells].map((c) => c.textContent.trim()).filter(Boolean).join(' | ')));
    else if (el.textContent.trim()) lines.push(el.textContent.trim());
  }
  return lines.join('\n');
}

function Lbl({ children, hint, htmlFor }) {
  return <label htmlFor={htmlFor} className="mb-1 flex items-baseline justify-between text-[13px] font-medium text-muted">{children}{hint && <span className="text-[12px] font-normal text-faint">{hint}</span>}</label>;
}

function ScoreRing({ score }) {
  const r = 44; const c = 2 * Math.PI * r;
  const tone = score >= 75 ? 'var(--st-offer)' : score >= 50 ? 'var(--st-followup)' : 'var(--st-rejected)';
  return (
    <div className="relative size-28 shrink-0" role="img" aria-label={`Keyword match ${score} percent`}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--line)" strokeWidth="9" />
        <circle cx="50" cy="50" r={r} fill="none" stroke={tone} strokeWidth="9" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} style={{ transition: 'stroke-dashoffset .6s ease' }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center"><div><div className="text-[26px] font-semibold leading-none text-ink">{score}%</div><div className="mt-0.5 text-[11px] text-muted">match</div></div></div>
    </div>
  );
}

export function JobMatch({ seed, onSaveJd }) {
  const toast = useToast();
  const [ready, setReady] = useState(false);
  const [resume, setResume] = useState('');
  const [jd, setJd] = useState('');
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const fileRef = useRef(null);

  useEffect(() => {
    (async () => {
      const s = (await getMeta('job-match')) ?? {};
      setResume(s.resume ?? ''); setJd(s.jd ?? ''); setCompany(s.company ?? ''); setRole(s.role ?? '');
      setReady(true);
    })();
  }, []);
  useEffect(() => {
    if (!seed) return;
    setJd(seed.jd || ''); setCompany(seed.company || ''); setRole(seed.role || '');
  }, [seed]);
  useEffect(() => {
    if (!ready) return undefined;
    const t = setTimeout(() => setMeta('job-match', { resume, jd, company, role }), 500);
    return () => clearTimeout(t);
  }, [ready, resume, jd, company, role]);

  const analysis = useMemo(() => analyse(resume, jd), [resume, jd]);
  const health = useMemo(() => (resume.trim() ? healthCheck(resume, analysis) : []), [resume, analysis]);
  const hasInputs = resume.trim() && jd.trim();

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = /\.docx$/i.test(file.name) ? await readDocx(file) : await file.text();
      if (!text.trim()) throw new Error('empty');
      setResume(text); toast(`Loaded ${file.name}`);
    } catch {
      toast(/\.pdf$/i.test(file.name) ? 'PDFs cannot be read here. Open it, select all, and paste the text.' : 'Could not read that file. Paste the text instead.');
    }
  };

  if (!ready) return <div className="grid flex-1 place-items-center text-muted">Opening Job Match…</div>;

  return (
    <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 sm:px-6 py-6">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-2 text-[26px] font-semibold tracking-tight text-ink"><Target className="text-[var(--accent)]" size={24} />Job Match</h1>
          <p className="mt-1 max-w-[62ch] text-[14.5px] text-muted">Paste a job description and your resume to see how well they match, which keywords are missing and what to fix. It runs in this browser. Nothing is uploaded.</p>
        </div>
        <button className="btn btn-outline" onClick={() => { setResume(SAMPLE_RESUME); setJd(SAMPLE_JD); setCompany('Brightcart'); setRole('Senior SDET'); toast('Sample loaded. Everything in it is fictional.'); }}><Wand2 size={15} />Try sample</button>
        {(resume || jd) && <button className="btn btn-ghost" onClick={() => { setResume(''); setJd(''); setCompany(''); setRole(''); }}><Trash2 size={15} />Clear</button>}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-line bg-surface p-4 sm:p-5" aria-label="Job">
          <h2 className="text-[16px] font-semibold text-ink">1. The job</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div><Lbl htmlFor="jm-company">Company</Lbl><input id="jm-company" className="field" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Brightcart" /></div>
            <div><Lbl htmlFor="jm-role">Job title</Lbl><input id="jm-role" className="field" value={role} onChange={(e) => setRole(e.target.value)} placeholder={analysis.title || 'Senior SDET'} /></div>
          </div>
          <div className="mt-3">
            <Lbl htmlFor="jm-jd" hint={`${jd.trim() ? jd.trim().split(/\s+/).length : 0} words`}>Job description</Lbl>
            <textarea id="jm-jd" rows={14} className="field resize-y leading-relaxed" value={jd} onChange={(e) => setJd(e.target.value)} placeholder="Paste the full job description. Keep headings such as Requirements so must-haves are detected." />
          </div>
          {seed?.jobId && jd.trim() && <button className="btn btn-outline mt-3" onClick={() => { onSaveJd?.(seed.jobId, jd); toast('Job description saved to the job'); }}><Save size={15} />Save JD to this job</button>}
        </section>

        <section className="rounded-2xl border border-line bg-surface p-4 sm:p-5" aria-label="Resume">
          <div className="flex items-center gap-2">
            <h2 className="flex-1 text-[16px] font-semibold text-ink">2. Your resume</h2>
            <button className="btn btn-outline" onClick={() => fileRef.current?.click()}><Upload size={15} />Upload .docx, .txt</button>
            <input ref={fileRef} type="file" accept=".docx,.txt,.md,text/plain" className="hidden" onChange={onFile} />
          </div>
          <div className="mt-3">
            <Lbl htmlFor="jm-resume" hint="Headings like EXPERIENCE, bullets starting with “- ”">Resume text</Lbl>
            <textarea id="jm-resume" rows={17} className="field resize-y font-mono text-[12.5px] leading-relaxed" value={resume} onChange={(e) => setResume(e.target.value)} placeholder={'Your Name\nSenior QA Engineer | Automation\nCity | email | phone\n\nEXPERIENCE\nRole | Company | Jan 2021 – Present\n- Achievement line…'} />
            <p className="mt-1.5 text-[12.5px] text-faint">Have a PDF? Open it, select all, copy, and paste here.</p>
          </div>
        </section>

        <section className="lg:col-span-2 rounded-2xl border border-line bg-surface p-4 sm:p-5" aria-label="Match results">
          {!hasInputs ? (
            <p className="text-[14px] text-muted">Add both a job description and your resume to see the match score, missing keywords and resume health.</p>
          ) : (
            <div className="grid gap-6 lg:grid-cols-[auto_1fr_1fr]">
              <div className="flex items-center gap-4 lg:flex-col lg:items-start">
                {analysis.score !== null && <ScoreRing score={analysis.score} />}
                <p className="max-w-[22ch] text-[13px] text-muted">Weighted by how often a keyword appears and whether it sits under Requirements. It is a guide, not an ATS verdict.</p>
              </div>
              <div>
                <h3 className="text-[14px] font-semibold text-ink">In your resume ({analysis.found.length})</h3>
                <div className="mt-2 flex flex-wrap gap-1.5">{analysis.found.map((t) => <span key={t.name} className="rounded-full border border-line bg-sunken px-2.5 py-1 text-[12.5px] text-ink"><Check size={11} className="mr-1 inline text-[var(--st-offer)]" />{t.name}</span>)}</div>
                <h3 className="mt-4 text-[14px] font-semibold text-ink">Not found ({analysis.missing.length})</h3>
                <p className="text-[12.5px] text-muted">Add the ones you truly have, with a real example. Skip the rest.</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {analysis.missing.map((t) => (
                    <span key={t.name} className="rounded-full border border-dashed border-line-strong px-2.5 py-1 text-[12.5px] text-muted">{t.name}{t.must && <span className="ml-1 text-[var(--st-rejected)]" title="Listed under requirements">*</span>}</span>
                  ))}
                </div>
                {analysis.missing.some((t) => t.must) && <p className="mt-2 text-[12px] text-faint">* appears under requirements</p>}
                {analysis.other.length > 0 && (
                  <>
                    <h3 className="mt-4 text-[14px] font-semibold text-ink">Other repeated words</h3>
                    <div className="mt-2 flex flex-wrap gap-1.5">{analysis.other.map((o) => <span key={o.word} className={`rounded-full border px-2.5 py-1 text-[12.5px] ${o.found ? 'border-line bg-sunken text-ink' : 'border-dashed border-line-strong text-muted'}`}>{o.word} ×{o.count}</span>)}</div>
                  </>
                )}
              </div>
              <div>
                <h3 className="text-[14px] font-semibold text-ink">Resume health</h3>
                <ul className="mt-2 space-y-2">
                  {health.map((h) => (
                    <li key={h.label} className="flex gap-2 text-[13px]">
                      {h.ok ? <Check size={15} className="mt-0.5 shrink-0 text-[var(--st-offer)]" /> : <AlertTriangle size={15} className="mt-0.5 shrink-0 text-[var(--st-followup)]" />}
                      <span><b className="font-medium text-ink">{h.label}.</b> <span className="text-muted">{h.detail}</span></span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
