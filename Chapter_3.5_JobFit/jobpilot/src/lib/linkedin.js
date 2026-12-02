const enc = encodeURIComponent;

export const LINKEDIN_HOME = 'https://www.linkedin.com/jobs/';

export const isLinkedInUrl = (url) => {
  try {
    return /(^|\.)linkedin\.com$/i.test(new URL(url).hostname);
  } catch {
    return false;
  }
};

/** Job search on LinkedIn for a role, optionally narrowed by company or location. */
export const searchJobsUrl = ({ role = '', company = '', location = '' } = {}) => {
  const keywords = [role, company].filter(Boolean).join(' ').trim();
  const params = [keywords && `keywords=${enc(keywords)}`, location && `location=${enc(location)}`].filter(Boolean).join('&');
  return `https://www.linkedin.com/jobs/search/${params ? `?${params}` : ''}`;
};

/** Direct LinkedIn job link if the saved link is one, else a search for this exact role at this company. */
export const jobLinkedInUrl = (job) =>
  isLinkedInUrl(job.jobUrl) ? job.jobUrl : searchJobsUrl({ role: (job.role || '').split(/\s[—–-]\s/)[0], company: job.companyName, location: (job.location || '').split(/[(,]/)[0].trim() });

/** Find recruiters and hiring managers at a company. */
export const findPeopleUrl = (company, term = 'recruiter') =>
  `https://www.linkedin.com/search/results/people/?keywords=${enc(`${company} ${term}`.trim())}`;

export const LINKEDIN_LINKS = {
  jobs: 'https://www.linkedin.com/jobs/',
  tracker: 'https://www.linkedin.com/jobs-tracker/',
  messaging: 'https://www.linkedin.com/messaging/',
  network: 'https://www.linkedin.com/mynetwork/',
};
