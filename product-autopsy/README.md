# PRODUCT AUTOPSY
**Every failed product has a story. We dissect it.**

An AI-powered product failure intelligence platform. Search any failed product, discontinued service or collapsed startup and get an evidence-based post-mortem. Every claim is labelled **verified fact**, **AI hypothesis** or **recommendation**, and links to real sources.

**Stack:** React 19 · TypeScript · Tailwind CSS v4 · Recharts · Lucide · Vercel Functions · Gemini API (free tier) · Wikipedia API · Hacker News API

---

## Features
- **Autopsy reports** include:
  - verdict and cause of death
  - interactive lifecycle timeline
  - ranked root causes
  - product–market fit radar
  - competitors and pricing
  - documented sentiment
  - Failure DNA
  - resurrection plan
  - evidence locker with clickable citations
- **Compare** any two cases: Failure DNA overlay, fit scores, metrics table and AI-written lessons.
- **Pre-mortem** for new ideas, built only on verified historical precedents: risk matrix, failure scenarios and assumption tests with kill criteria.
- **Failure DNA library**: 12 recurring failure patterns and how often each appears across your cases.
- **Evidence integrity report** on every analysis: shows exactly which claims the verifier downgraded and why.
- **Exports** to Markdown, JSON or print-to-PDF. A local case archive means re-opening a report costs nothing.

See **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** for the product brief, architecture, responsible-AI design, metrics and risks.

---

## Deploy to Vercel (≈10 minutes, free, no coding)

1. **Get a free Gemini API key.** Go to https://aistudio.google.com/apikey, choose **Create API key** and copy it. No billing account is needed.
2. **Put the code on GitHub.**
   - Create a new empty repository at https://github.com/new.
   - Choose **uploading an existing file** and drag in the contents of this folder. Skip `node_modules` (it won't exist yet) and never upload a `.env` file.
3. **Import into Vercel.**
   - Go to https://vercel.com/new and sign in with GitHub.
   - **Import** the repository. Vercel detects Vite automatically; leave the build settings as they are.
4. **Add your key.** Before clicking Deploy, open **Environment Variables** and add:
   - Name: `GEMINI_API_KEY`
   - Value: your key
5. **Deploy.** Click **Deploy**. When it finishes, open the URL; the header should show `● LIVE · gemini-2.5-flash`.

If you add or change the key later, go to **Project → Settings → Environment Variables**, then **Deployments → ⋯ → Redeploy**.

### Optional settings
| Variable | Default | Purpose |
|---|---|---|
| `GEMINI_MODEL` | `gemini-2.5-flash` | Analysis model |
| `GEMINI_FALLBACK_MODELS` | `gemini-2.5-flash-lite,gemini-3.5-flash-lite` | Tried in order if the main model is retired or overloaded |
| `GEMINI_GROUNDING_MODEL` | `gemini-2.5-flash` | Model used for live Google Search grounding (free on 2.5 models) |
| `ENABLE_SEARCH_GROUNDING` | `true` | Set to `false` to use Wikipedia and Hacker News only |
| `RATE_LIMIT_PER_10_MIN` | `8` | Analyses allowed per IP every 10 minutes |

## Run locally
Requires Node 20+.
```bash
npm install
cp .env.example .env.local   # then paste your GEMINI_API_KEY into .env.local
npm run dev                  # http://localhost:5173 — frontend and API together
```
Other commands:
- `npm test` runs the verifier and pipeline tests offline against mocked APIs.
- `npm run typecheck` type-checks the project.
- `npm run build` creates a production build.

## Project structure
```
api/          Vercel Functions (thin HTTP wrappers): autopsy, compare, premortem, health
server/       Pipelines, Gemini REST client, retrieval, verifier, schemas, prompts
shared/       Types and Failure DNA taxonomy, used by both server and UI
src/          React app: pages/, components/, lib/ (api client, router, storage, export)
tests/        node:test suites + offline fixtures (fictional products)
docs/         Product brief and architecture
```

## How the guardrails work
The model sees a numbered evidence pack (S1…Sn). Before results reach the browser, `server/verify.ts` applies these checks:
- A **fact** must cite a source that really exists in the evidence pack.
- Every number in a fact must appear in the cited source text.
- Any quote of four or more words must appear verbatim in the sources.

A claim that fails any check is downgraded to a hypothesis and flagged in the UI. Fit scores and risk indices are always shown as AI judgements, and pre-mortem precedents are kept only if a matching Wikipedia article exists. Details: **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** and the in-app **Method** page.

## Costs
**£0** on free tiers (Gemini free tier, Vercel Hobby, public Wikipedia and Hacker News APIs).
- An autopsy uses 2 Gemini calls.
- A pre-mortem uses 3 Gemini calls.
- A compare uses 1 Gemini call.

Free-tier quotas are limited. The app caches results, rate-limits by IP and shows a clear message when the quota runs out.

## Limitations
- Case files are stored per browser. There are no accounts in the MVP.
- Grounded web excerpts are Gemini's summaries of pages, so open the link to confirm.
- Hacker News is not a representative customer sample, and the reports say so.
- The rate limiter is per server instance. For stronger protection, add Vercel Firewall rules or Upstash.

## Troubleshooting
| Symptom | Fix |
|---|---|
| Header shows "API KEY MISSING" | Add `GEMINI_API_KEY` in Vercel, then redeploy |
| "free Gemini quota is exhausted" | Wait (quotas reset daily), or set `ENABLE_SEARCH_GROUNDING=false` to reduce usage |
| "AI provider is unavailable" | The model may be retired: set `GEMINI_MODEL` to a current Flash model listed at https://ai.google.dev/gemini-api/docs/models |
| "No sources could be found" | Use the product's full name, e.g. "Google Glass" rather than "Glass" |
