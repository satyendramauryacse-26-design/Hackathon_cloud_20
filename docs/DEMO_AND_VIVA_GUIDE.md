# CloudWise — Deployment, Demo Video & Viva Playbook

Use this checklist to deploy CloudWise cleanly with **₹0 cost / no card**, record a crisp 2–3 minute demo video, and ace the 3-minute viva.

---

## A. Step-by-Step Zero-Cost Deployment (Vercel + Neon + GitHub)

### 1. Push to your OWN public GitHub repository
Make steady commits from your own GitHub account inside the 48-hour window:
```bash
git init
git add .
git commit -m "feat: initial CloudWise config, math engine, and API routes"
git branch -M main
git remote add origin https://github.com/<YOUR_USERNAME>/cloudwise-abes.git
git push -u origin main
```
*(Tip: Commit in 3–5 logical slices across your build window to earn full marks on "Code quality and GitHub".)*

### 2. Provision Neon Free PostgreSQL (No Card)
1. Sign up at `neon.tech` using your **college email** (never enter a card).
2. Create a new project (`cloudwise-db`).
3. Open **SQL Editor** and run `db/schema.sql` (the app also creates the table automatically on first query).
4. Copy the **pooled** connection string (`DATABASE_URL`, contains `sslmode=require`).

### 3. Deploy on Vercel Hobby (No Card)
1. Sign up at `vercel.com` using your **GitHub / college email** (Hobby Free tier).
2. Click **Add New → Project** and import your public GitHub repository.
3. Add **Environment Variables** in Vercel Project Settings:
   - `ROLL_NO` = your exact ABES roll number
   - `DATABASE_URL` = your Neon pooled PostgreSQL URL
   - `ENABLE_LOCAL_STORE` = `false` *(ensures strict stateless cloud DB mode)*
   - *(Optional AI Bonus)* `HF_API_TOKEN` = your free Hugging Face token (no card)
4. Click **Deploy**.
5. Verify live endpoints:
   - Open `https://<your-app>.vercel.app/`
   - Open `https://<your-app>.vercel.app/health` → confirm JSON returns your `roll_no`, `"problem": 2`, and the **exact 7-char commit SHA** from GitHub!
   - Save a scenario → copy its `/scenario/{id}` URL → open in an Incognito tab to prove it persists in Postgres!

> **Important Rule:** Do **not** push or redeploy after the hour-48 deadline. Open your app once a day for 7 days after submission so free tiers stay warm.

---

## B. 2–3 Minute Demo Video Script (Unlisted YouTube / Google Drive)

- **0:00 – 0:25 | Intro & Architecture:** Show the homepage (`CloudWise`), state your name, roll number, and Problem 2. Briefly flash `docs/architecture-diagram.svg` (Vercel PaaS/Serverless + Neon Postgres Free, zero card).
- **0:25 – 0:55 | AI Bonus + Interactive Curve:** Type *"ABES exam portal for 1,500 students, spikes at 9 AM & 5 PM, 400 GB PDFs, grades must stay on campus"* → click **Auto-fill Form**. Drag bars on the **24-hour curve** to show instant live recalculation.
- **0:55 – 1:25 | Recommendation & Cost Ledger:** Highlight the **Service + Deployment Verdict**, click **Inspect rule trace**, expand a **"Show the math"** receipt on the Monthly Cost Table, and toggle **Compare Small / Med / Large**.
- **1:25 – 1:55 | Elasticity Simulator & SLA Breaches:** Switch between **IaaS** and **PaaS**, point to **over-provisioning waste %**, **money saved**, and the **red SLA breach dots** caused by the 1-hour scale-up delay.
- **1:55 – 2:20 | Bonus Features:** Show the **Mixed Plan Optimizer** (`r` reserved + burst optimal bar) and **Break-Even Horizon** crossover month, then click **Export PDF** to download a real report.
- **2:20 – 2:50 | Cloud Persistence, Compare & Health:** Click **Save & Share**, open `/scenario/{id}`, open `/compare` for two scenarios side by side, hit `/how-we-decide` API Playground (`POST /api/estimate`), and finish on **`GET /health`**.

---

## C. 3-Minute Viva Cheat Sheet

| Likely Evaluator Question | Crisp Answer |
| --- | --- |
| **Where are the Page 1 system parameters stored?** | All in one file: `src/config/cloudwise.config.ts` (`targetUtilisation: 0.7`, `minInstances: 1`, `scaleUpDelayHours: 1`, plus every rate card price). |
| **How does your 1-hour scale-up delay detect SLA breaches?** | In `src/lib/calculator.ts` (`simulateElasticity`), we run a 48-hour cycle (warm-up + steady-state 24h) so even midnight wrap-around spikes are caught. Scale-down is immediate; scale-up waits `delay` hours in a pending map. Any hour where `servingInstances < requiredInstances` is logged as a breach (`warning` if >70% target, `critical` if >100% raw capacity). |
| **How does your Mixed Plan Optimizer find the cheapest mix?** | `optimizeMixedPlan()` tests every integer base count `r = 0..peakInstances`, paying `r × 720h × 0.60 × rate` for reserved base VMs plus on-demand overflow only when `required[h] > r`, picking the global minimum. |
| **Why does your app stay stateless?** | Production runs on Vercel Serverless Functions with `ENABLE_LOCAL_STORE=false`. Nothing is stored in server memory or disk; every saved scenario is persisted in Neon PostgreSQL (`JSONB`). PDFs are rendered purely client-side via `jspdf`. |
| **What happens if 800 students use it simultaneously?** | Static UI & live calculator run on CDN + browser (0 backend load). Serverless functions auto-scale for API calls. First bottleneck is Postgres connection limits on save/list bursts — solved by Neon's pooled `-pooler` connection string, short CDN caching, and Zod validation before hitting DB. |
| **Likely live change request (e.g. change target utilisation from 70% to 80%):** | Open `src/config/cloudwise.config.ts` → edit `targetUtilisation: 0.7` to `0.8` → commit & push → Vercel redeploys automatically and `/health` updates its commit SHA. *(You can also preview the exact effect instantly in the What-If Parameter Sandbox!)* |

---

## D. Exporting Architecture Diagram as PNG/PDF

If the submission form asks for **PNG or PDF** instead of SVG:
1. Open `docs/architecture-diagram.svg` in Chrome/Edge.
2. Press `Ctrl+P` → **Save as PDF** (Landscape, Background graphics ON, Margins: None), **OR** take a full-resolution screenshot and save as PNG.
