export class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** fetch with a timeout; turns network failures and bad JSON into readable errors. */
export async function request(service, url, options = {}, timeout = 20000) {
  let res;
  try {
    res = await fetch(url, { redirect: 'error', ...options, signal: AbortSignal.timeout(timeout) });
  } catch (e) {
    throw new AppError(502, e.name === 'TimeoutError' ? `${service} did not respond in time.` : `Could not reach ${service}. Check the URL and your network.`);
  }
  const body = await res.json().catch(() => null);
  if (res.ok && body === null) throw new AppError(502, `${service} returned an unreadable response. Check the URL.`);
  return { res, body };
}
