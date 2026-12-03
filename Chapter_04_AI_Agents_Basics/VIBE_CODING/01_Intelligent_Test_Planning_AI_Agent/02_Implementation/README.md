# Jira Test Plan Generator

Enter a Jira issue ID and get a draft test plan that follows [Test_Plan_Template.md](src/backend/Test_Plan_Template.md). React frontend, Express backend. Jira is only read, never changed.

Live app: https://itpg.vercel.app

## Run

Needs Node.js 20.19+ or 22.12+.

```bash
npm install
npm start            # builds the frontend, then serves everything
```

Open http://localhost:3040.

## Configuration

The prompt mentions `config.md`; this project uses a `.env` file instead. The backend loads the nearest `.env` found in a parent folder. See [.env.example](.env.example).

| Variable | Needed for |
|---|---|
| `JIRA_BASE_URL`, `JIRA_EMAIL`, `JIRA_API_TOKEN` | Reading issues (Jira Cloud, REST API v3) |
| `GROQ_API_KEY` | Generating with Groq (default) |
| `GROQ_MODEL` | Optional. Default `openai/gpt-oss-120b` |
| `OLLAMA_URL`, `OLLAMA_MODEL` | Optional, for a local model |

## Use

1. On **Main page**, enter an issue ID such as `QA-123` and click **Generate**.
2. On **Settings**, load your `.env` file or type the values, then test the connections. Values stay in the browser tab until you refresh; the server does not save them. The last LLM tested successfully is the one used.
3. Review the draft before using it.

The Jira issue content is sent to the selected LLM. With Groq, it leaves your machine.

## Deploy to Vercel

```bash
npx vercel login
npx vercel deploy --prod
```

Visitors can load their own `.env` on the Settings page. The owner can also add `JIRA_BASE_URL`, `JIRA_EMAIL`, `JIRA_API_TOKEN`, `GROQ_API_KEY` and `APP_PASSWORD` as Vercel environment variables: they are used only for requests that carry the app password, and are never used if `APP_PASSWORD` is unset. Hosted mode accepts only `https://*.atlassian.net` Jira addresses and does not offer Ollama.

## Layout

```
src/backend/    server.js (API), jira.js, llm.js, errors.js, Test_Plan_Template.md
api/            Vercel entry point
src/frontend/   main.jsx, style.css, index.html
verify.mjs      checks
```

## Verification

- `node verify.mjs`: **mock** Jira and mock Ollama. Covers input validation, 401/403/404, unreachable Jira, token not sent to the frontend or to a changed URL, and rejection of output that ignores the template.
- `node verify.mjs --live-llm`: **mock** Jira with the real Groq model.

## Limitations

- Only the section headings, title and status line are checked by code. The content needs human review.
- Jira content over 12,000 characters is truncated, and only the last 10 comments are read. Attachments are not read.
- Temperature is 0 with a fixed seed, but output can still vary between runs.
- Groq free-tier rate limits can reject large or rapid requests.
- No login. Locally, the server listens on 127.0.0.1 only.
