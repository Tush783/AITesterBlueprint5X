import { addDays, todayISO } from './dates';
import { STATUS_BY_ID } from './constants';
import { uid } from './jobs';

const li = (q) => `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(q)}`;

/**
 * Sample pipeline, dated relative to today so ages and follow-ups always look current.
 * `d` = days ago applied, `f` = follow-up offset from today (negative = overdue),
 * `path` = stages the card moved through, with days-ago for each move.
 */
const SAMPLE = [
  { companyName: 'Freshworks', role: 'Senior SDET — Platform', resumeUsed: 'SDET_Resume_v4', salaryRange: '₹38–48 LPA', location: 'Bengaluru (hybrid)', notes: 'Referral from Kiran (EM, Freddy AI team). Panel: DSA + Playwright framework design.', status: 'interview', priority: 'high', d: 19, f: 2, path: [['applied', 19], ['followup', 12], ['interview', 6]] },
  { companyName: 'Zerodha', role: 'QA Engineer — Kite', resumeUsed: 'QA_Lead_Resume_v4', salaryRange: '₹30–40 LPA', location: 'Bengaluru (onsite)', notes: 'Small team, very hands-on. Take-home: test plan for order placement flows.', status: 'interview', priority: 'high', d: 24, f: 0, path: [['applied', 24], ['interview', 10]] },
  { companyName: 'Intuit', role: 'Staff Quality Engineer', resumeUsed: 'QA_Lead_Resume_v4', salaryRange: '₹55–70 LPA', location: 'Bengaluru (hybrid)', notes: 'Offer letter received. Decision due by Friday — negotiate joining bonus.', status: 'offer', priority: 'high', d: 41, f: 3, path: [['applied', 41], ['interview', 28], ['offer', 3]] },
  { companyName: 'Groww', role: 'Lead SDET — Payments', resumeUsed: 'SDET_Resume_v4', salaryRange: '₹45–60 LPA', location: 'Bengaluru', notes: 'Recruiter: Ananya M. Followed up after 10 days of silence.', status: 'followup', priority: 'high', d: 16, f: -2, path: [['applied', 16], ['followup', 5]] },
  { companyName: 'Thoughtworks', role: 'Quality Analyst Consultant', resumeUsed: 'QA_Lead_Resume_v4', salaryRange: '', location: 'Pune (hybrid)', notes: 'Pinged hiring manager on LinkedIn.', status: 'followup', priority: 'medium', d: 13, f: 4, path: [['applied', 13], ['followup', 3]] },
  { companyName: 'Adobe', role: 'Automation Engineer II', resumeUsed: 'Automation_Resume_v2', salaryRange: '₹32–42 LPA', location: 'Noida (hybrid)', notes: 'Applied through careers portal. Tailored for Selenium → Playwright migration.', status: 'applied', priority: 'medium', d: 6, f: 8, path: [['applied', 6]] },
  { companyName: 'Cloudflare', role: 'Software Engineer in Test', resumeUsed: 'SDET_Resume_v4', salaryRange: '$140–175K', location: 'Remote (APAC)', notes: 'Strong match on API + load testing.', status: 'applied', priority: 'high', d: 3, f: 11, path: [['applied', 3]] },
  { companyName: 'PhonePe', role: 'QA Manager — Insurance', resumeUsed: 'Manager_Resume_v1', salaryRange: '₹50–65 LPA', location: 'Bengaluru', notes: 'Insurance domain fits well. No reply yet.', status: 'applied', priority: 'medium', d: 22, f: -1, path: [['applied', 22]] },
  { companyName: 'Sauce Labs', role: 'Developer Advocate — Testing', resumeUsed: 'Automation_Resume_v2', salaryRange: '$110–135K', location: 'Remote', notes: '', status: 'applied', priority: 'low', d: 1, f: 14, path: [['applied', 1]] },
  { companyName: 'Datadog', role: 'Senior QA Engineer — Synthetics', resumeUsed: '', salaryRange: '$150–190K', location: 'Remote (India)', notes: 'Read their synthetics docs before applying. Ask Meera for a referral.', status: 'wishlist', priority: 'high', d: 0, f: 2, path: [] },
  { companyName: 'GitLab', role: 'Software Engineer in Test, Verify', resumeUsed: '', salaryRange: '', location: 'Remote', notes: 'All-remote. Needs Ruby + RSpec — brush up first.', status: 'wishlist', priority: 'medium', d: 0, f: 7, path: [] },
  { companyName: 'Juspay', role: 'SDET — Hyperswitch', resumeUsed: '', salaryRange: '₹28–36 LPA', location: 'Bengaluru', notes: '', status: 'wishlist', priority: 'low', d: 0, f: null, path: [] },
  { companyName: 'Walmart Global Tech', role: 'Staff SDET', resumeUsed: 'SDET_Resume_v4', salaryRange: '₹48–62 LPA', location: 'Bengaluru', notes: 'Cleared OA and two technical rounds. Hiring manager round next.', status: 'interview', priority: 'medium', d: 33, f: 5, path: [['applied', 33], ['interview', 18]] },
  { companyName: 'Meesho', role: 'SDET III', resumeUsed: 'SDET_Resume_v3', salaryRange: '₹35–45 LPA', location: 'Bengaluru', notes: 'Rejected after system design round. Feedback: go deeper on test infra scaling.', status: 'rejected', priority: 'medium', d: 47, f: null, path: [['applied', 47], ['interview', 35], ['rejected', 26]] },
  { companyName: 'Twilio', role: 'QA Engineer — Messaging', resumeUsed: 'QA_Lead_Resume_v3', salaryRange: '', location: 'Remote', notes: 'Auto-rejection email.', status: 'rejected', priority: 'low', d: 52, f: null, path: [['applied', 52], ['rejected', 40]] },
  { companyName: 'Salesforce', role: 'Lead Member of Technical Staff — Quality', resumeUsed: 'QA_Lead_Resume_v3', salaryRange: '₹60–75 LPA', location: 'Hyderabad', notes: 'Role closed internally.', status: 'rejected', priority: 'medium', d: 63, f: null, path: [['applied', 63], ['followup', 50], ['rejected', 44]], archived: true },
];

export function buildSampleJobs() {
  const today = todayISO();
  const ts = (daysAgo, hour = 10) => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    d.setHours(hour, 15, 0, 0);
    return d.toISOString();
  };

  return SAMPLE.map(({ d, f, path, ...j }) => {
    const created = ts(d + (j.status === 'wishlist' ? 2 : 1), 9);
    const log = [{ type: 'created', timestamp: created, detail: `Added to ${STATUS_BY_ID[path[0]?.[0] ?? j.status].label}` }];
    path.slice(1).forEach(([stage, ago]) =>
      log.push({ type: 'status_change', timestamp: ts(ago, 14), detail: `Moved to ${STATUS_BY_ID[stage].label}`, to: stage }),
    );
    if (j.notes) log.push({ type: 'notes_change', timestamp: ts(Math.max(0, (path.at(-1)?.[1] ?? 1) - 1), 18), detail: 'Notes updated' });
    if (j.archived) log.push({ type: 'archived_change', timestamp: ts(30, 11), detail: 'Archived' });
    const slug = j.companyName.toLowerCase().replace(/[^a-z0-9]+/g, '');
    const idx = SAMPLE.findIndex((x) => x.companyName === j.companyName);
    const people = ['Priya Nair', 'Rohan Gupta', 'Meera Iyer', 'Karan Shah', 'Anjali Rao', 'Vikram Das'];
    const hr = [{ id: uid(), name: people[idx % people.length], email: `careers@${slug}.example.com`, phone: `+91 80 4${String(100 + idx).padStart(3, '0')} 2${String(10 + j.companyName.length).padStart(2, '0')}0` }];
    if (idx % 3 === 0) hr.push({ id: uid(), name: people[(idx + 3) % people.length], email: `talent.${people[(idx + 3) % people.length].split(' ')[0].toLowerCase()}@${slug}.example.com`, phone: '' });
    return {
      archived: false,
      hrContacts: hr,
      ...j,
      id: uid(),
      jobUrl: li(`${j.companyName} ${j.role.split('—')[0]}`.trim()),
      appliedDate: j.status === 'wishlist' ? today : addDays(today, -d),
      followUpDate: f === null ? '' : addDays(today, f),
      createdAt: created,
      updatedAt: log.at(-1).timestamp,
      activityLog: log,
    };
  });
}
