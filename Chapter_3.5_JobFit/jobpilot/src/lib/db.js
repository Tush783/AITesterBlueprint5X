import { openDB } from 'idb';

const DB_NAME = 'jobpilot-job-tracker';
const DB_VERSION = 1;

let dbPromise;

function getDB() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('jobs')) {
          const store = db.createObjectStore('jobs', { keyPath: 'id' });
          store.createIndex('status', 'status');
          store.createIndex('updatedAt', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta');
        }
      },
    });
  }
  return dbPromise;
}

export async function getAllJobs() {
  return (await getDB()).getAll('jobs');
}

export async function putJob(job) {
  return (await getDB()).put('jobs', job);
}

export async function putJobs(jobs) {
  const db = await getDB();
  const tx = db.transaction('jobs', 'readwrite');
  await Promise.all([...jobs.map((j) => tx.store.put(j)), tx.done]);
}

export async function deleteJob(id) {
  return (await getDB()).delete('jobs', id);
}

export async function replaceAllJobs(jobs) {
  const db = await getDB();
  const tx = db.transaction('jobs', 'readwrite');
  await tx.store.clear();
  await Promise.all([...jobs.map((j) => tx.store.put(j)), tx.done]);
}

export async function getMeta(key) {
  return (await getDB()).get('meta', key);
}

export async function setMeta(key, value) {
  return (await getDB()).put('meta', value, key);
}
