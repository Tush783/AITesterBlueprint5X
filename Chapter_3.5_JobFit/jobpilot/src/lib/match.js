/**
 * Job match engine. Runs fully in the browser: no API, no upload.
 * Compares a resume with a job description by keywords, weighted by how often
 * a term appears and whether it sits under Requirements.
 */

// [canonical name, ...aliases]
const TERMS = [
  ['Playwright'], ['Selenium', 'selenium webdriver', 'webdriver'], ['Cypress'], ['Appium'], ['Puppeteer'], ['WebdriverIO', 'webdriver io'],
  ['Postman'], ['REST Assured', 'restassured', 'rest-assured'], ['SoapUI'], ['Karate'], ['Swagger', 'openapi'],
  ['API testing', 'api automation', 'rest api', 'rest apis', 'restful', 'web services'], ['GraphQL'], ['Contract testing', 'pact'],
  ['JMeter'], ['k6'], ['Gatling'], ['LoadRunner'], ['Performance testing', 'load testing', 'stress testing', 'performance engineering'],
  ['Security testing', 'owasp', 'penetration testing', 'vulnerability'], ['Accessibility testing', 'accessibility', 'wcag'],
  ['Mobile testing', 'ios and android', 'android'], ['Cross-browser testing', 'cross browser'],
  ['Test automation', 'automation testing', 'automated testing', 'automation framework', 'automation frameworks', 'test automation framework'],
  ['Manual testing'], ['Exploratory testing'], ['Regression testing', 'regression suite'], ['Smoke testing', 'sanity testing'],
  ['End-to-end testing', 'e2e', 'end to end testing'], ['UAT', 'user acceptance testing'], ['Integration testing'], ['Unit testing'],
  ['Risk-based testing'], ['Shift-left', 'shift left'], ['Test strategy'], ['Test plan', 'test planning', 'test plans'],
  ['Test cases', 'test case design', 'test design'], ['Test management'], ['Defect management', 'defect tracking', 'bug tracking', 'defect triage'],
  ['Root cause analysis', 'rca'], ['Page Object Model', 'pom', 'page object'], ['BDD', 'behaviour-driven', 'behavior-driven'], ['TDD', 'test-driven'], ['Cucumber', 'gherkin'],
  ['TestNG'], ['JUnit'], ['pytest'], ['NUnit'], ['Jest'], ['Mocha'], ['Robot Framework'],
  ['Java'], ['Python'], ['JavaScript'], ['TypeScript'], ['C#'], ['.NET'], ['Kotlin'], ['Go', 'golang'], ['Node.js', 'nodejs'], ['SQL'], ['NoSQL'], ['Bash', 'shell scripting'],
  ['CI/CD', 'ci cd', 'cicd', 'continuous integration', 'continuous delivery', 'continuous deployment'], ['Jenkins'], ['GitHub Actions'], ['GitLab CI'], ['Azure DevOps', 'azure pipelines'], ['CircleCI'],
  ['Git'], ['Docker'], ['Kubernetes', 'k8s'], ['AWS', 'amazon web services'], ['Azure'], ['GCP', 'google cloud'], ['Terraform'],
  ['Jira'], ['Xray'], ['TestRail'], ['Zephyr'], ['Confluence'], ['BrowserStack'], ['Sauce Labs'], ['SonarQube'], ['Grafana'], ['Datadog'], ['Splunk'],
  ['Microservices'], ['Kafka'], ['RabbitMQ'], ['MongoDB'], ['PostgreSQL', 'postgres'], ['MySQL'], ['Oracle'], ['Snowflake'], ['ETL', 'data pipelines'], ['Data testing', 'data validation', 'data quality'],
  ['Agile'], ['Scrum'], ['Kanban'], ['SAFe'], ['SDLC'], ['STLC'], ['DevOps'], ['Observability', 'monitoring'],
  ['Leadership', 'team lead', 'lead a team', 'leading a team'], ['Mentoring', 'mentor', 'coaching'], ['Stakeholder management', 'stakeholders'], ['Cross-functional'],
  ['AI', 'artificial intelligence'], ['Machine learning', 'ml'], ['LLM', 'llms', 'large language model', 'large language models', 'generative ai', 'genai'], ['Prompt engineering'],
  ['Insurance'], ['Fintech'], ['Banking'], ['Payments'], ['Capital markets'], ['Telecom'], ['E-commerce', 'ecommerce'], ['Healthcare'], ['Retail'],
];

const STOP = new Set(`about above across after also another any are around been being below between both build building can could does each etc every from have having help helping into join just like make many more most must need needs not our out over per plus role roles same should some such than that their them then there these they this those through very want well were what when where which while will with within without work working would you your
experience experienced team teams strong ability skills skill years year including include candidate candidates company position responsibilities requirements preferred required ideal looking opportunity opportunities environment business success good great excellent knowledge understanding using use used ensure ensuring support supporting new high quality engineer engineers engineering software testing test`.split(/\s+/));

const WEAK = /^(responsible for|worked on|helped|helping|involved in|handled|participated in|took part in|assisted|tasked with)\b/i;
const REQ_HEAD = /^(?:#+\s*)?(requirements?|qualifications?|must[- ]haves?|what you['’]?ll (?:bring|need)|what we['’]?re looking for|you have|you bring|skills(?: and experience)?|who you are|about you|minimum qualifications|basic qualifications|preferred qualifications|nice to have)\b/i;
const OTHER_HEAD = /^(?:#+\s*)?(responsibilities|what you['’]?ll do|the role|about (?:us|the (?:team|company|role))|benefits|perks|what we offer|why join|how to apply|our values|life at)\b/i;

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const aliasRe = (a) => new RegExp(`(?<![\\w+#.])${esc(a)}(?![\\w+#])`, 'gi');
const countAny = (text, aliases) => aliases.reduce((n, a) => n + (text.match(aliasRe(a))?.length ?? 0), 0);
const hasAny = (text, aliases) => aliases.some((a) => aliasRe(a).test(text));
const BULLET = /^\s*(?:[-•*–—·▪●◦■]|\d+[.)])\s+/;
const wordsOf = (s) => (s.trim() ? s.trim().split(/\s+/).length : 0);

export function analyse(resumeText, jdText) {
  const resume = resumeText ?? '';
  const jd = jdText ?? '';
  if (!jd.trim()) return { terms: [], score: null, found: [], missing: [], other: [], title: '' };

  let inReq = false;
  const req = [];
  let title = '';
  for (const raw of jd.split(/\r?\n/)) {
    const l = raw.trim();
    if (!l) continue;
    if (!title && l.length < 90) title = l.replace(/^#+\s*/, '');
    if (l.length < 70 && REQ_HEAD.test(l)) { inReq = true; continue; }
    if (l.length < 70 && OTHER_HEAD.test(l)) { inReq = false; continue; }
    if (inReq) req.push(l);
  }
  const reqText = req.join('\n');

  const terms = [];
  for (const [name, ...aliases] of TERMS) {
    const all = [name.toLowerCase(), ...aliases];
    const count = countAny(jd, all);
    if (!count) continue;
    const must = reqText ? countAny(reqText, all) > 0 : count > 1;
    terms.push({ name, aliases: all, count, must, weight: Math.min(3, count) + (must ? 1 : 0), found: hasAny(resume, all) });
  }
  terms.sort((a, b) => b.weight - a.weight || a.name.localeCompare(b.name));

  const total = terms.reduce((n, t) => n + t.weight, 0);
  const got = terms.filter((t) => t.found).reduce((n, t) => n + t.weight, 0);
  const known = new Set(terms.flatMap((t) => t.aliases.flatMap((a) => a.split(/\W+/))));
  const freq = new Map();
  for (const w of jd.toLowerCase().match(/[a-z][a-z+#-]{4,}/g) ?? []) {
    if (STOP.has(w) || known.has(w)) continue;
    freq.set(w, (freq.get(w) ?? 0) + 1);
  }
  const rl = resume.toLowerCase();
  const other = [...freq].filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]).slice(0, 8)
    .map(([word, count]) => ({ word, count, found: rl.includes(word) }));

  return {
    terms,
    score: total ? Math.round((100 * got) / total) : null,
    found: terms.filter((t) => t.found),
    missing: terms.filter((t) => !t.found),
    other,
    title,
  };
}

/* Resume structure, only as much as the health check needs. */

const HEAD = /^(?:professional\s+)?(?:summary|profile|objective|career objective|core (?:skills|competencies)|(?:technical |key )?skills|(?:work |professional |employment )?(?:experience|history)|education|certifications?|licen[cs]es?|projects?|achievements?|awards?|languages?|interests|publications|training|tools|declaration)(?:\s*(?:&|and)\s*\w+)?$/i;

function isHeading(line) {
  const s = line.replace(/^[#*\s]+/, '').replace(/[:*\s]+$/, '');
  if (!s || s.length > 45) return false;
  return HEAD.test(s) || (/^[A-Z][A-Z0-9 &/,'-]{2,40}$/.test(s) && !/@|\d{4}/.test(s));
}

function sectionsOf(text) {
  const out = [];
  let cur = null;
  for (const raw of (text ?? '').replace(/\r/g, '').split('\n')) {
    const t = raw.trim();
    if (!t) continue;
    if (isHeading(t)) { cur = { title: t.replace(/^[#*\s]+/, '').replace(/[:*\s]+$/, ''), lines: [] }; out.push(cur); } else if (cur) cur.lines.push({ bullet: BULLET.test(raw), text: t.replace(BULLET, '') });
  }
  return out;
}

const startVerb = (t) => (t.match(/^[A-Za-z-]+/)?.[0] ?? '').toLowerCase();

/** Rule-based resume checks. Facts only, no scores. */
export function healthCheck(resumeText, analysis) {
  const sections = sectionsOf(resumeText);
  const bullets = sections.filter((s) => /experience|employment|history|projects?/i.test(s.title)).flatMap((s) => s.lines.filter((l) => l.bullet));
  const withNum = bullets.filter((b) => /\d/.test(b.text)).length;
  const weak = bullets.filter((b) => WEAK.test(b.text));
  const seen = new Map();
  bullets.forEach((b) => seen.set(startVerb(b.text), (seen.get(startVerb(b.text)) ?? 0) + 1));
  const dupes = [...seen].filter(([v, n]) => v && n > 1);
  const words = wordsOf(resumeText);
  const hasEmail = /@/.test(resumeText);
  const hasPhone = /\+?\d[\d\s().-]{8,}/.test(resumeText);
  const hasSummary = sections.some((s) => /summary|profile|objective/i.test(s.title));
  const out = [
    { ok: hasEmail && hasPhone, label: 'Contact details', detail: hasEmail && hasPhone ? 'Email and phone found.' : 'Add both an email and a phone number.' },
    { ok: hasSummary, label: 'Summary', detail: hasSummary ? 'Summary section found.' : 'No summary. A short one with years, domains and your top certification helps.' },
  ];
  if (bullets.length) {
    const pct = Math.round((100 * withNum) / bullets.length);
    out.push({ ok: pct >= 35, label: 'Impact numbers', detail: `${withNum} of ${bullets.length} bullets carry a number (${pct}%). Aim for 35% or more, using real figures only.` });
    out.push({ ok: weak.length === 0, label: 'Strong openers', detail: weak.length ? `${weak.length} bullet${weak.length > 1 ? 's start' : ' starts'} with a weak opener such as "${weak[0].text.split(' ').slice(0, 2).join(' ')}".` : 'No weak openers.' });
    out.push({ ok: dupes.length === 0, label: 'Unique starting verbs', detail: dupes.length ? `Repeated: ${dupes.slice(0, 4).map(([v, n]) => `${v} (${n}x)`).join(', ')}.` : 'Every bullet starts with a different verb.' });
  } else {
    out.push({ ok: false, label: 'Experience bullets', detail: 'No bullets found under Experience. Start each achievement line with "- ".' });
  }
  if (analysis.score !== null) out.push({ ok: analysis.score >= 70, label: 'Keyword match', detail: `${analysis.found.length} of ${analysis.terms.length} job keywords appear in your resume (${analysis.score}% weighted).` });
  out.push({ ok: words >= 300 && words <= 950, label: 'Length', detail: `${words} words. About 2 pages is 450 to 900 words.` });
  return out;
}
