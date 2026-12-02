import { useCallback, useEffect, useRef, useState } from 'react';
import * as db from '../lib/db';
import { applyChanges, createJob, dummyContacts } from '../lib/jobs';
import { buildSampleJobs } from '../lib/sample';

/**
 * Single source of truth for jobs. State updates are optimistic; every change
 * is written to IndexedDB immediately, and a failed write rolls back.
 */
export function useJobs({ onError } = {}) {
  const [jobs, setJobs] = useState([]);
  const [savedResumes, setSavedResumes] = useState([]);
  const [ready, setReady] = useState(false);
  const jobsRef = useRef(jobs);
  jobsRef.current = jobs;

  useEffect(() => {
    let alive = true;
    Promise.all([db.getAllJobs(), db.getMeta('resumes'), db.getMeta('dummy-hr-v1')])
      .then(async ([all0, resumes, seeded]) => {
        if (!alive) return;
        let all = all0;
        // One time: give existing jobs made-up HR contacts so the feature is visible. Real ones can replace them.
        if (!seeded) {
          const filled = all.map((j, i) => (j.hrContacts?.length ? j : { ...j, hrContacts: dummyContacts(j, i) }));
          if (filled.some((j, i) => j !== all[i])) await db.putJobs(filled);
          await db.setMeta('dummy-hr-v1', true);
          all = filled;
        }
        setJobs(all);
        setSavedResumes(resumes ?? []);
        setReady(true);
      })
      .catch((e) => {
        onError?.(`Couldn't open local storage: ${e.message}`);
        setReady(true);
      });
    return () => { alive = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const persist = useCallback(async (op, rollback) => {
    try {
      await op();
    } catch (e) {
      rollback?.();
      onError?.(`Couldn't save: ${e.message}`);
    }
  }, [onError]);

  const rememberResume = useCallback((name) => {
    if (!name) return;
    setSavedResumes((prev) => {
      if (prev.includes(name)) return prev;
      const next = [...prev, name];
      db.setMeta('resumes', next).catch(() => {});
      return next;
    });
  }, []);

  const addJob = useCallback((fields) => {
    const job = createJob(fields);
    setJobs((prev) => [...prev, job]);
    rememberResume(job.resumeUsed);
    persist(() => db.putJob(job), () => setJobs((prev) => prev.filter((j) => j.id !== job.id)));
    return job;
  }, [persist, rememberResume]);

  const updateJob = useCallback((id, changes) => {
    const before = jobsRef.current.find((j) => j.id === id);
    if (!before) return null;
    const after = applyChanges(before, changes);
    setJobs((prev) => prev.map((j) => (j.id === id ? after : j)));
    if (changes.resumeUsed) rememberResume(changes.resumeUsed);
    persist(() => db.putJob(after), () => setJobs((prev) => prev.map((j) => (j.id === id ? before : j))));
    return after;
  }, [persist, rememberResume]);

  const removeJob = useCallback((id) => {
    const job = jobsRef.current.find((j) => j.id === id);
    if (!job) return null;
    setJobs((prev) => prev.filter((j) => j.id !== id));
    persist(() => db.deleteJob(id), () => setJobs((prev) => [...prev, job]));
    return job;
  }, [persist]);

  /** Put back an exact job (used by Undo after delete). */
  const restoreJob = useCallback((job) => {
    setJobs((prev) => [...prev.filter((j) => j.id !== job.id), job]);
    persist(() => db.putJob(job));
  }, [persist]);

  /** mode: 'merge' (same id overwrites) or 'replace' (wipe first). */
  const importJobs = useCallback(async (incoming, mode = 'merge') => {
    const prevJobs = jobsRef.current;
    let next;
    if (mode === 'replace') {
      next = incoming;
    } else {
      const map = new Map(prevJobs.map((j) => [j.id, j]));
      incoming.forEach((j) => map.set(j.id, j));
      next = [...map.values()];
    }
    setJobs(next);
    await persist(
      () => (mode === 'replace' ? db.replaceAllJobs(next) : db.putJobs(incoming)),
      () => setJobs(prevJobs),
    );
  }, [persist]);

  const loadSample = useCallback(() => importJobs(buildSampleJobs(), 'merge'), [importJobs]);
  const clearAll = useCallback(() => importJobs([], 'replace'), [importJobs]);

  return { jobs, ready, savedResumes, addJob, updateJob, removeJob, restoreJob, importJobs, loadSample, clearAll };
}
