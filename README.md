# CloudWise — Service-Model, Deployment & Cost Advisor

## 1. Project Overview

- **Project Name:** CloudWise
- **Student Name:** `[YOUR FULL NAME]`
- **University Roll Number:** `[YOUR ROLL NUMBER]`
- **Problem Chosen:** Problem 2 — CloudWise (ABES Cloud Hackathon 2026 · 25VA302)
- **Summary (≤ 15 words):** Advises startups on cloud models, simulates elastic scaling, and compares ABES Cloud costs.

> All prices come strictly from the fictional ABES Cloud rate card. All costs are simulated; nothing is actually billed.

---

## 2. System Parameters

Every official Page 1 system parameter and ABES Cloud rate card value is centralized in **one file**: [`src/config/cloudwise.config.ts`](src/config/cloudwise.config.ts).

| Parameter | Official Value | Code Key |
| --- | --- | --- |
| Target utilisation | `70%` (`0.70`) per instance | `SYSTEM_PARAMETERS.targetUtilisation` |
| Minimum instances | `1`, at every hour | `SYSTEM_PARAMETERS.minInstances` |
| Scale-up delay | `1 hour` | `SYSTEM_PARAMETERS.scaleUpDelayHours` |
| Billing month | `30 days` (`720 hours`) | `SYSTEM_PARAMETERS.daysPerMonth` / `hoursPerMonth` |

Formula implemented in `src/lib/calculator.ts`:

```
instancesNeeded(h) = max(minInstances, ceiling(rps(h) ÷ (instanceCapacity × targetUtilisation)))
```

All recommendation rule thresholds live alongside it (`RECOMMENDATION_THRESHOLDS`), and the full rule catalog lives in `src/lib/rules.ts` so the UI (`/how-we-decide`) and runtime engine never diverge.

---

## 3. Technical Architecture

![CloudWise Architecture Diagram](docs/architecture-diagram.svg)

*(Export `docs/architecture-diagram.svg` to PNG/PDF or open it directly in any browser before uploading to the submission form.)*

| Layer | Where It Runs | Service Model | Why This Choice Fits |
| --- | --- | --- | --- |
| **Frontend (UI)** | Vercel Hobby (Global Edge CDN) | **PaaS** | Zero server provisioning, automatic HTTPS, fast static/edge asset delivery for Next.js App Router pages & Recharts dashboards. |
| **Backend (API)** | Vercel Serverless Functions (`/api/*`, `/health`) | **PaaS / Serverless** | Stateless per-request execution, auto-scales to zero when idle (zero cost), injects `VERCEL_GIT_COMMIT_SHA` automatically for `/health`. |
| **Database** | Neon Free PostgreSQL (or Supabase Free) | **SaaS / DBaaS** | Managed serverless Postgres over SSL (`DATABASE_URL`); stores saved scenarios & shareable `/scenario/{id}` snapshots durably across redeploys. |
| **Object Storage** | *Not needed* | — | Scenario PDF reports are generated client-side via `jspdf`, keeping the backend 100% stateless with zero disk writes. |
| **Optional AI Bonus** | Hugging Face Inference API (free token) | **SaaS** | Converts plain-English workload descriptions into structured JSON. Gracefully falls back to a deterministic local parser if no key is configured. |
| **CI/CD & Code** | GitHub Public Repo → Vercel Git Integration | **SaaS** | Every push to `main` builds and deploys automatically with commit SHA traceability. |

**Stateless guarantee:** Zero runtime data is stored in server memory or local disk in production. Restarting or redeploying never loses saved scenarios.

---

## 4. Proof of Zero Cost

| Service | Plan Used | Free Quota | Card Required? |
| --- | --- | --- | --- |
| **Vercel** | Hobby (Free) | ~100 GB bandwidth, 100 GB-hrs functions, 100k invocations/mo | **No** |
| **Neon** *(or Supabase)* | Free Tier | 1 GB Postgres, 100 compute-hours, no expiry | **No** |
| **GitHub** | Free Public Repo | Unlimited public repositories & commits | **No** |
| **Hugging Face** *(optional)* | Free Inference Token | Free API tier for AI workload parsing | **No** |

**Confirmation:** No credit card or debit card was entered on any platform, and no paid or pay-as-you-go plan or trial upgrade was started.

---

## 5. Scaling to 800 Users

If all 800 ABES students open CloudWise simultaneously:

1. **What happens first (Edge & Stateless Compute):** Static UI pages, JS bundles, and client-side charts are served directly from Vercel's global CDN edge cache — unaffected by 800 concurrent visitors. Live interactive estimation runs directly in the browser using the pure TypeScript engine (`src/lib/calculator.ts`), generating **zero backend load** as users drag the curve or tweak sliders.
2. **What fails first (Database Connection Bottleneck):** If all 800 users click **"Save & Share"** or load `/scenarios` in the same second, the first bottleneck is **Neon/Supabase free-tier PostgreSQL connection limits and cold-start wake time** (Neon scales to zero after 5 min idle; first query takes ~1–3 s, and `pg` pools with `max: 5` per warm serverless instance can saturate concurrent DB connections).
3. **How elasticity handles it:**
   - **Frontend / API tier:** Vercel Serverless Functions spawn parallel isolated instances automatically to handle concurrent `POST /api/estimate` and `GET /health` bursts with zero manual VM sizing.
   - **Database tier:** Switching `DATABASE_URL` to Neon's built-in **PgBouncer pooled connection string (`-pooler`)** multiplexes hundreds of short-lived serverless connections safely over a small Postgres pool. Adding short `Cache-Control` headers on public read routes (`GET /api/scenarios/[id]`) and a CDN cache eliminates redundant DB reads.
   - **Rate limiting / graceful degradation:** Zod validation rejects malformed payloads at zero DB cost, and optional AI calls time out cleanly at 12 s with instant deterministic fallback so external AI latency never blocks core features.

---

## 6. Setup and API

### Local Setup

```bash
git clone https://github.com/<your-username>/<your-repo>.git
cd <your-repo>
cp .env.example .env.local
npm install
npm run test:engine   # verifies every Page 1 formula & edge case
npm run dev           # starts http://localhost:3000
```

### Environment Variables (from `.env.example`)

| Variable | Purpose |
| --- | --- |
| `ROLL_NO` | Your university roll number returned by `GET /health` |
| `GIT_COMMIT_SHA` | Optional manual commit override (auto-filled by Vercel/Render/Git) |
| `DATABASE_URL` | PostgreSQL connection string (Neon Free / Supabase Free) — **required in production** |
| `ENABLE_LOCAL_STORE` | Local dev only (`true` allows `.local-data/scenarios.json` when `DATABASE_URL` is blank) |
| `HF_API_TOKEN` | Optional free Hugging Face token for AI plain-English form autofill |
| `HF_MODEL_ID` | Optional Hugging Face model ID (defaults to `mistralai/Mistral-7B-Instruct-v0.3`) |
| `GEMINI_API_KEY` | Optional alternative free Google AI Studio key for AI autofill |
| `NEXT_PUBLIC_APP_URL` | Optional canonical public URL for share links & PDF reports |

> **Security:** `.env.local` is gitignored. Never commit real credentials or tokens.

### API Endpoints

| Method & Path | Description |
| --- | --- |
| `GET /health` *(alias `/api/health`)* | Mandatory health check returning `{ "roll_no", "problem": 2, "commit" }` |
| `POST /api/estimate` | Accepts workload JSON, validates with Zod, returns full cost breakdown (compute, storage, transfer separated), elasticity simulation, SLA breach hours, mixed-plan optimum, break-even curve, and rule trace |
| `GET /api/scenarios` | Lists saved scenarios from PostgreSQL |
| `POST /api/scenarios` | Saves a new scenario and returns `{ id, shareUrl, scenario }` |
| `GET /api/scenarios/[id]` | Fetches a single saved scenario by ID |
| `DELETE /api/scenarios/[id]` | Deletes a saved scenario by ID |
| `POST /api/parse-workload` | Optional AI bonus: converts plain-English description into validated workload JSON |

#### Example `POST /api/estimate` Request

```bash
curl -X POST http://localhost:3000/api/estimate \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Campus Food Delivery",
    "users": 1500,
    "hourlyRps": [95,45,20,10,8,12,28,60,85,75,90,180,390,460,210,120,135,190,340,520,490,380,260,160],
    "storageGb": 240,
    "dataOutGb": 680,
    "needsOsControl": false,
    "dataMustStayOnCampus": false,
    "sharedWithPartnerInstitutions": false,
    "preferredVmSize": "auto"
  }'
```

---

## 7. Important Links

- **Live Demo (Frontend):** `[PASTE YOUR VERCEL URL]`
- **Backend Health Endpoint:** `[PASTE YOUR VERCEL URL]/health`
- **Public GitHub Repository:** `[PASTE YOUR GITHUB REPO URL]`
- **Demo Video (2–3 min, unlisted):** `[PASTE YOUR YOUTUBE / DRIVE LINK]`

---

## 8. Declaration

This submission is my own individual work completed within the 48-hour hackathon window, and I can explain every file and make a live change during the viva.

- **AI tools used and what for:** `[Declare honestly, e.g., Used Antigravity / Gemini for architectural scaffolding, TypeScript debugging, and documentation review; verified all formulas, deployed, tested, and understand every module.]`
