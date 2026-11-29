<div align="center">

<img src="./docs/assets/banner-en.svg" alt="CVLens — Applied AI Career & Hybrid ATS Platform" width="100%" />

<br />

**[🇹🇷 Türkçe](./README.md)** · **[🇬🇧 English](./README.en.md)**

<br />

[![CI](https://github.com/Rassmm/CVLens/actions/workflows/ci.yml/badge.svg)](https://github.com/Rassmm/CVLens/actions/workflows/ci.yml)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-149eca?style=flat&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?style=flat&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06b6d4?style=flat&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Gemini API](https://img.shields.io/badge/Gemini-Multi--Model_Failover-4285f4?style=flat&logo=google&logoColor=white)](https://ai.google.dev/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%2B_RLS-3ecf8e?style=flat&logo=supabase&logoColor=white)](https://supabase.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-f59e0b?style=flat)](./LICENSE)

<br />

[Overview](#-overview--motivation) ·
[Modules](#-5-module-career-pipeline) ·
[Architecture](#-system-architecture) ·
[Hybrid Scoring](#-hybrid-scoring-model) ·
[API Reference](#-api-endpoints) ·
[Setup](#-local-setup) ·
[Evaluation](#-evaluation-metrics)

</div>

---

## 🎯 Overview & Motivation

**CVLens** is an end-to-end **Full-Stack & Applied AI** career workbench built as a university software engineering project to solve three common problems students and job seekers face:

* **Black-Box ATS Scores:** Most resume checkers ask an LLM for a single opaque score that is inconsistent and hard to act on.
* **AI Hallucinations:** Generic AI resume rewriters fabricate metrics, roles, or technologies that put candidates at risk in interviews.
* **Fragmented Workflow:** Building a CV, matching against job descriptions, tailoring bullets, writing cover letters, and practicing technical interviews are usually scattered across disconnected tools.

**How CVLens Solves It:**
* **Transparent Hybrid Scoring:** Combines a `40%` deterministic rules engine with `60%` Gemini Structured Output in code.
* **Zero-Hallucination Guardrails:** Never invents unverified experience; missing impact metrics become explicit `[%X]` / `[N ms]` placeholders.
* **Auto EN/TR Language Detection & Multi-Model Failover:** Automatically detects English/Turkish inputs and transparently fails over across a curated Gemini model pool on `429`/`503` errors.
* **Privacy-by-Design:** Raw PDFs and CV text are **never persisted to the database** — cross-module handoff lives exclusively in browser `sessionStorage`.

---

## 🚀 5-Module Career Pipeline

<div align="center">
  <img src="./docs/assets/workflow-en.svg" alt="CVLens 5-Module End-to-End Career Pipeline" width="100%" />
</div>

<br />

| # | Module | Route | Key Capabilities |
| :-: | :--- | :--- | :--- |
| **01** | **AI CV Builder** | `/create` | 5-step wizard for students & professionals; turns casual notes into impact bullets, generates section/skill coaching tips, supports 1-click section enhancement, and exports Classic ATS / Modern A4 PDFs. |
| **02** | **Hybrid ATS Analyzer** | `/analyze` | Server-side PDF parsing with `unpdf` (including embedded hyperlinks behind icons), `40% + 60%` hybrid score, *Must-Have / Nice-to-Have* gap ranking, Diff bullet rewrites, and Supabase history. |
| **03** | **CV Tailoring Studio** | `/tailor` | Hallucination-free tailoring with `[%X]` metric placeholders, opt-in skill confirmation chips, live *Before → After* deterministic ATS score, and vector A4 PDF / Markdown export. |
| **04** | **Cover Letter Studio** | `/cover-letter` | Maps concrete CV achievements to job requirements; supports *Corporate / Bold / Concise* tones, EN/TR languages, live word counter, A4 PDF, Markdown, and one-click email copy. |
| **05** | **Technical Interview Prep** | `/interview-prep` | Generates `Mixed / Deep Technical / System Design / STAR` questions from your CV, JD, and skill gaps; scores answers `0–100` live with feedback, red flags, follow-up questions, and PDF guide export. |

> All modules are registered from a single source of truth ([`lib/toolsRegistry.ts`](./lib/toolsRegistry.ts)) and are fully mobile-responsive.

---

## 🏗 System Architecture

```mermaid
flowchart LR
  CREATE["AI CV Wizard (/create)"] -->|"Raw Profile + Goal"| BAPI["POST /api/build-cv & /enhance"]
  BAPI -->|"CV + AI Coaching"| HANDOFF["sessionStorage Handoff"]

  UI["Next.js 16 App Router UI"] -->|"PDF + Job Description"| API["POST /api/analyze"]
  API -->|"Signature + Size Check"| PDF["unpdf Parser (Text + Embedded Links)"]
  PDF -->|"cvText, links, jdText"| DET["Deterministic Engine (40%)"]
  PDF -->|"XML Isolation + EN/TR Detect"| GEM["Gemini Client (Standard/Fast + Failover)"]

  DET -->|"Keywords / Metrics / Structure"| HYB["Hybrid Scorer"]
  GEM -->|"Validated JSON (60%)"| HYB

  HYB -->|"Summary Only (No Raw CV)"| DB[("Supabase public.analyses + RLS")]
  HYB -->|"extractedCv + Result"| HANDOFF

  HANDOFF -->|"/tailor"| TAILOR["CV Tailor & Live ATS"]
  HANDOFF -->|"/cover-letter"| COVER["Cover Letter Studio"]
  HANDOFF -->|"/interview-prep"| INTERVIEW["Interview Simulator"]
```

### Key Engineering Highlights

* **Centralized Multi-Model Failover ([`lib/geminiClient.ts`](./lib/geminiClient.ts)):** Routes requests by latency/quality tier (`standard`: `gemini-2.5-flash`; `fast`: `gemini-3-flash-preview`), tracks per-model cooldowns, and automatically fails over on `429`, `404`, `503`, or schema validation failures.
* **Deterministic EN/TR Detection ([`lib/textUtils.ts`](./lib/textUtils.ts)):** Detects document language before LLM invocation so English and Turkish CVs/JDs produce consistently localized outputs, section headers, and dates.
* **Structured Output + Runtime Validation:** Uses `@google/genai` (`v1beta`) with strict JSON `responseSchema`, runtime sanitization, and `0–100` score clamping.
* **Prompt-Injection Isolation & Privacy:** Wraps untrusted inputs in `<cv>` and `<job_description>` XML delimiters. Supabase `public.analyses` enforces Row Level Security (`UPDATE`/`DELETE` disabled) and gracefully degrades when unconfigured. See [`SECURITY.md`](./SECURITY.md) for details.
* **Vector UTF-8 A4 PDF Engine:** Renders clean light-theme A4 HTML inside an isolated `<iframe>` for browser printing—preserving selectable text and full Unicode/Turkish character fidelity.

---

## 📊 Hybrid Scoring Model

$$\text{Total Score} = \text{round}\left(0.40 \times \text{Deterministic} + 0.60 \times \text{Semantic}\right)$$

| Layer | Weight | Sub-Components |
| :--- | :---: | :--- |
| **Deterministic**<br>[`lib/deterministicScorer.ts`](./lib/deterministicScorer.ts) | **40%** | • **Technical Keywords (50%):** ~120 aliased tech terms (handles `C++`, `.NET`, `CI/CD`, prevents `Tailwind CSS` / `CSS` double-counting)<br>• **Metric Density (30%):** Share of bullets containing measurable impact (`%`, `ms`, `FPS`, `x`, currency; excludes year ranges, merges wrapped lines)<br>• **Structure & Links (20%):** Email, LinkedIn, GitHub (including embedded PDF annotations), 350–1200 word balance, 4 core sections |
| **Semantic**<br>[`lib/geminiAnalyzer.ts`](./lib/geminiAnalyzer.ts) | **60%** | • **Experience Fit (40%):** Seniority, scope, and responsibility alignment<br>• **Project Relevance (35%):** Domain overlap of shipped projects<br>• **Technical Depth (25%):** Architecture, scale, performance, and testing maturity |

> The LLM never computes the final score—[`lib/hybridScorer.ts`](./lib/hybridScorer.ts) computes both the semantic weighted average and the final `40/60` composite deterministically in code.

---

## 🔌 API Endpoints

All AI endpoints set `export const maxDuration = 60` for Vercel Serverless compatibility.

| Method | Endpoint | Gemini Tier | Purpose |
| :---: | :--- | :---: | :--- |
| `POST` | `/api/build-cv` | `standard` | Builds a structured CV + section & skill coaching from raw notes |
| `POST` | `/api/build-cv/enhance` | `fast` | Enhances a single CV section on demand |
| `POST` | `/api/analyze` | `standard` | Validates PDF, parses text/links, runs hybrid scoring, saves summary |
| `POST` | `/api/tailor` | `standard` | Tailors CV to a target JD with zero-hallucination rules |
| `POST` | `/api/cover-letter` | `fast` | Generates an evidence-mapped cover letter |
| `POST` | `/api/interview-prep` | `standard` | Generates targeted technical, system design, gap, and STAR questions |
| `POST` | `/api/interview-prep/evaluate` | `fast` | Scores a candidate answer (`0–100`) with feedback and follow-up |
| `GET` | `/api/history` | — | Lists recent analysis summaries from Supabase `public.analyses` |

---

## 🧪 Evaluation Metrics

Measured via `npm run eval` across 5 controlled CV/JD pairs in [`fixtures/evalCases.ts`](./fixtures/evalCases.ts):

| Case | Expected Band | Det (40%) | Sem (60%) | Total | Schema | Must-Have | Diffs | Latency (ms) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `case-01-strong-fullstack` | `high` | 89 | 91 | **90** | `OK` | 1 | 3 | 6300 |
| `case-02-mid-backend-gap` | `medium` | 49 | 50 | **50** | `OK` | 8 | 5 | 5842 |
| `case-03-junior-ai-engineer` | `medium` | 72 | 77 | **75** | `OK` | 1 | 3 | 5856 |
| `case-04-domain-mismatch` | `low` | 36 | 11 | **21** | `OK` | 8 | 3 | 7169 |
| `case-05-sparse-frontend` | `low` | 25 | 32 | **29** | `OK` | 8 | 5 | 7129 |

* **Primary Model:** `gemini-2.5-flash` · **Schema Pass Rate:** `5/5 (100%)`
* **Latency:** Mean `6459 ms` (`Median: 6300 ms · Min: 5842 ms · Max: 7169 ms`)
* **Ranking Consistency (Strong > Mismatch & Sparse):** `✓ Consistent`

---

## 💻 Local Setup

### 1. Clone & Install
```bash
git clone https://github.com/Rassmm/CVLens.git
cd CVLens
npm install
```

### 2. Configure Environment Variables
```bash
cp .env.example .env.local
```

| Variable | Required | Default / Description |
| :--- | :---: | :--- |
| `GEMINI_API_KEY` | **Yes** | API key from [Google AI Studio](https://aistudio.google.com/apikey) |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` (standard tier tasks) |
| `GEMINI_FAST_MODEL` | No | `gemini-3-flash-preview` (low-latency tier tasks) |
| `GEMINI_FALLBACK_MODELS` | No | Comma-separated fallback models for quota/429 failover |
| `SUPABASE_URL` | No | Supabase project URL (optional; history disables gracefully if unset) |
| `SUPABASE_SERVICE_ROLE_KEY` | No | Server-side primary key (never prefix with `NEXT_PUBLIC_`) |
| `SUPABASE_PUBLISHABLE_KEY` | No | Server-side fallback key when Service Role Key is unset |

### 3. Apply Supabase Schema *(Optional)*
Run [`supabase/schema.sql`](./supabase/schema.sql) in the Supabase SQL Editor to enable the history panel.

### 4. Start Development Server & Run Checks
```bash
npm run dev

# Verification checks (also executed automatically in GitHub Actions CI)
npx tsc --noEmit --incremental false
npm run lint
npm run test:scorer
npm run build
```

---

## 🤝 Contributing, Security & License

* See [`CONTRIBUTING.md`](./CONTRIBUTING.md) for development guidelines and PR checklist.
* See [`SECURITY.md`](./SECURITY.md) for privacy boundaries and vulnerability reporting.
* Detailed architecture notes (Turkish): [`docs/yapilanlar-ve-mimari.md`](./docs/yapilanlar-ve-mimari.md).
* Licensed under the [MIT License](./LICENSE).

---

<div align="center">
  <sub>Built as a university project by <strong>Rasim Rahimli</strong> (<a href="https://github.com/Rassmm">@Rassmm</a>).</sub>
</div>
