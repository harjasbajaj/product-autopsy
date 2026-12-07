# Product Autopsy — Product Brief & Architecture

## 1. Problem
PMs, founders and investors study failed products to avoid repeating them, but the evidence is scattered across news, Wikipedia and forums. Generic AI chat answers this fast but blends facts, guesses and invented numbers, so the output can't be trusted.

## 2. Users & jobs to be done
| User | Job |
|---|---|
| Product manager | "Before I pitch a similar bet, show me why the last ones died." |
| Founder | "Stress-test my idea against real precedents (pre-mortem)." |
| Investor / strategist | "Compare two failures and extract transferable patterns." |

## 3. MVP scope (shipped)
| Feature | Implementation |
|---|---|
| AI failure analysis | `/api/autopsy`: retrieve → analyse → verify |
| Lifecycle timeline | Dated events with phase, interactive track |
| Root cause analysis | Ranked causes, severity 1–5, mapped to Failure DNA |
| Product–market fit | 6 dimensions scored 0–10, always labelled as AI assessment |
| Competitor & pricing | Only from sources; empty state if no evidence (never estimated) |
| Customer sentiment | Themes from documented reception + real Hacker News comments; no generated reviews |
| Failure DNA | Closed 12-pattern taxonomy; library page with cross-case frequency |
| Resurrection plan | 3 strategies + phased roadmap, labelled hypothetical |
| Compare | Deterministic shared DNA + AI differences/lessons from the two reports only |
| Pre-mortem | Propose analogues → verify on Wikipedia → scenarios, risk matrix, assumption tests |
| Exports | Markdown, JSON, print-to-PDF |

**Out of scope for MVP (roadmap):** user accounts & shared links (needs a DB, e.g. Supabase free tier), persistent server cache (Vercel KV/Upstash), more sources (news APIs, app-store reviews), human review queue, evaluation dashboard.

## 4. Architecture
```
Browser (React SPA, hash router)
  │  POST /api/autopsy  ── NDJSON progress stream ──►
  ▼
Vercel Function (Node)                 server/
  1. Retrieve  ─ Wikipedia API ............ sources/wikipedia.ts
               ─ Gemini + Google Search .... gemini.ts (generateGrounded)
               ─ Hacker News Algolia API ... sources/hackernews.ts
     → numbered evidence pack S1…Sn ........ evidence.ts
  2. Analyse   ─ Gemini, JSON schema-constrained ... schemas.ts, prompts.ts
  3. Verify    ─ citation / figure / quote checks .. verify.ts
     → Dossier (shared/types.ts)
  Cache (in-memory 24h) · rate limit per IP · input sanitisation
```
Key decisions:
- **Two-step retrieve-then-analyse** instead of one grounded call: grounding + structured output aren't reliably combinable on free-tier models, and a separate evidence pack lets code verify the output.
- **Verification in code, not prompts.** Prompts ask for good behaviour; `verify.ts` enforces it and reports every downgrade in the UI.
- **No SDKs.** Gemini is called over REST; runtime dependencies are only React, Recharts and Lucide.
- **Model fallback chain.** Retired or overloaded models fall through to the next configured model.
- **Graceful degradation.** If search grounding is unavailable or out of quota, the report runs on Wikipedia + HN and says so.
- **Local-first archive.** Reports live in localStorage, so re-opening them is free and no database is needed.

## 5. Responsible-AI design
1. Three-tier claim labels: fact / hypothesis / recommendation.
2. Facts need a valid citation, and every number and quote must appear in the cited text, or the claim is downgraded.
3. Invented source IDs are stripped.
4. Closed taxonomy for classification.
5. "Propose then verify" for pre-mortem precedents.
6. Scores are always opinions.
7. Evidence level and open questions make gaps visible.
8. Hacker News is described as community opinion, not customers.

## 6. Success metrics (to instrument post-MVP)
- **North star:** share of reports where the reader opens at least one citation (trust and checkability).
- **Quality:** downgrade rate per report (lower is better), share of claims that are verified facts, and user "flag as wrong" rate.
- **Reliability:** p95 latency under 60s and error rate.
- **Cost:** API calls per report (target: 2), and cache hit rate.

## 7. Cost model
Gemini free tier + free public APIs + Vercel Hobby comes to £0 at portfolio scale. Each autopsy makes 2 Gemini calls, a pre-mortem makes 3, and a compare makes 1.

## 8. Risks
| Risk | Mitigation |
|---|---|
| Free-tier quota exhausted | Rate limit, caching, local archive, fallback models, clear error |
| Model deprecations | `GEMINI_MODEL` / `GEMINI_FALLBACK_MODELS` env vars |
| Figure check false negatives (e.g. "1.75bn" vs "1,750 million") | Errs on the side of downgrading — conservative by design |
| Thin evidence for obscure products | Evidence level, open questions, short sections instead of padding |
