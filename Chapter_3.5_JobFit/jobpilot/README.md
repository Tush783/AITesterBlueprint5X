# JobPilot: a local-first job tracker

A Kanban job application tracker built with React 18, Vite, Tailwind CSS v4 and IndexedDB (via `idb`).
There's no backend and no login. Your data stays in your browser.

## Run it

You need Node.js 20.19 or newer on the 20.x line, or 22.12 or newer (required by Vite 8).

```bash
npm install
npm run dev
```

The app opens at http://localhost:5173. On first launch you'll see an empty board. Click **Try with sample jobs** to load a demo pipeline, or **Add your first job**.

Production build: `npm run build`, then `npm run preview`.

## What it does

**Board**
- Six stages: Wishlist, Applied, Follow-up, Interview, Offer, Rejected
- Drag and drop with `@dnd-kit/core`. It works with a mouse, on touch screens (press and hold) and from the keyboard (focus a card, press Space, use the arrow keys, press Space to drop)
- Every move can be undone from the toast. Moving a card from Wishlist to Applied sets today as the applied date and adds a follow-up for one week later
- Each column scrolls on its own and shows its card count. You can add a job straight into a column with its **+** button
- Cards show the company, role, resume, salary, days since you applied, a follow-up badge, priority and a link to the job post
- Applications with no reply after 14 days are flagged on the card

**Pipeline overview**
- A proportional bar shows every stage, plus your response rate
- Click a stage count to jump to its column (Board) or filter by that stage (List)
- A follow-up strip lists overdue, due-today and upcoming follow-ups. Click one to open the job

**Job details panel**
- Move a job to any stage, snooze or complete its follow-up, edit notes inline (they save when you click away), archive, delete
- A full activity history: every stage change, resume change and edit, with timestamps

**Add / edit form**
- Company and job title are required. Link format and date order are checked before saving
- Warns you if you already track the same company and role
- Resume names you've used before appear as suggestions
- Quick follow-up buttons: in 3 days, 1 week, 2 weeks
- `Ctrl/Cmd + Enter` saves

**LinkedIn shortcuts** (all open in a new tab; nothing is sent to LinkedIn from the app)
- A LinkedIn button in the header opens LinkedIn Jobs. If you've typed something in the search box, it searches LinkedIn for that instead. Its arrow menu links to My jobs, Messaging and My network
- Cards and the List view show the LinkedIn logo when a job's link is a LinkedIn page
- The job panel has **Find recruiters** and **Find hiring managers** for that company, and **Find this job** when no link is saved
- The add/edit form has **Find on LinkedIn**, which searches for the role and company you've typed

**List view**: a sortable table of every job.

**Insights**: response rate, average time to first interview, how far applications get, which resume gets the most replies, and applications per week.

**Search, sort and filter**: search across company, role and notes, with matches highlighted. Sort by date (newest or oldest), priority, follow-up date or company. Filter by priority, resume, follow-up (overdue, due today, next 7 days, later, none set; each option shows its count) and archived status.

**Data**
- Every add, edit, move and delete is written to IndexedDB immediately
- Delete asks for confirmation, then gives you an Undo
- **Data → Back up as JSON** / **Export as CSV** / **Restore from JSON**. Restore can add to your jobs or replace them. It also reads other trackers' exports shaped like `{ "jobs": [...] }`, and maps statuses such as `follow-up` and priorities such as `critical`

**Polish**: light and dark themes (follows your system on first load), keyboard shortcuts, accessible focus states, screen-reader announcements for drag and drop, and reduced-motion support.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `N` | Add a job |
| `/` | Search |
| `B` / `L` / `I` | Board, List, Insights |
| `T` | Toggle theme |
| `?` | Show all shortcuts |
| `Esc` | Close a dialog or clear search |

## Project structure

```
src/
  lib/
    db.js          IndexedDB wrapper (idb): jobs store + meta store
    jobs.js        create/update with activity log, import/export, sort/filter
    dates.js       local-date helpers (days since, due labels)
    constants.js   stages, priorities, sort options
    sample.js      demo pipeline, dated relative to today
  hooks/
    useJobs.js     state + persistence (optimistic, rolls back on failure)
    useTheme.js    theme and saved UI preferences
  components/
    Board.jsx      DnD context, columns, drag overlay
    JobCard.jsx    card, follow-up badge, search highlight
    JobForm.jsx    add/edit modal with validation
    JobDetail.jsx  side panel with stage stepper + activity timeline
    ListView.jsx   sortable table
    Insights.jsx   stats and charts
    Chrome.jsx     header, pipeline overview, follow-up strip, toolbar
    Extras.jsx     empty state, shortcuts, import dialog
    ui.jsx         dialog, drawer, menu, toasts, small atoms
```

## Data model

```js
{
  id, companyName, role, jobUrl, resumeUsed, appliedDate, salaryRange,
  location, notes, status, priority, followUpDate, archived,
  createdAt, updatedAt,
  activityLog: [{ type, timestamp, detail, to? }]
}
```

Data is stored in the IndexedDB database `jobpilot-job-tracker` (object store `jobs`, keyed by `id`, indexed on `status` and `updatedAt`). Clearing your browser's site data deletes it, so use **Back up as JSON** now and then.

## Interview rounds

Jobs in the Interview column can be set to a round (Recruiter screen, Aptitude, First/Second/Third, Technical, Coding, Managerial, HR, Assignment, Final) in the form or the detail panel. It shows on the card and in the activity log.

## LinkedIn

The LinkedIn icon on each card opens the saved LinkedIn job link, or searches LinkedIn for that exact role at that company.

## Job Match (press K)

Paste a job description and your resume (or upload `.docx` / `.txt`) to see a weighted keyword match score, which keywords are missing (starred when listed under Requirements) and a resume health check. It runs in your browser; nothing is uploaded. Open any job and choose "Match my resume" to load its saved job description.

## Job History and HR contacts

The **Job History** tab (press H), separate from Job Match, listing every company you applied to with the applied date, the rejected date, and the date you can reapply (6 months after a rejection). Each job can hold several HR contacts (name, email, phone). They are grouped by company, shown together in the table, and can be reused when you add another role at the same company. Sample contacts use `example.com` addresses and made-up numbers. Export to CSV from the tab.

On the board, each card has a contacts button (people icon with a count). Open it to add, edit, copy or remove HR contacts for that job. Contacts already saved for the same company can be added with one click. Existing jobs get made-up sample contacts once, which you can edit or remove.
