# The Agent Trio — Multi-Agent AI Event Planner

**Live Demo:** https://the-agent-trio.onrender.com

A real-time, self-correcting multi-agent event planning system built for **PromptWars x Syntax Squad**. Given an event type, target date, budget cap, guest count, and currency (`₹ INR` or `$ USD`), three specialized AI agents collaborate over Server-Sent Events (SSE) to decompose constraints, synthesize a structured execution plan, stress-test it with deterministic Python validators + qualitative AI audits, and iteratively refine the plan until it is production-ready.

---

## Multi-Agent Architecture (PromptWars x Syntax Squad)

```
EventRequest (type, date, budget, guests, currency)
   │
   ▼
[1] Mastermind  ──►  MastermindBrief (constraints, subtasks, budget guidance)
   │
   ▼
[2] Workhorse   ──►  Draft EventPlan (24h HH:MM schedule, budget items, checklist)
   │
   ▼
[3] Hybrid Devil's Advocate
   ├── Deterministic Python Checks (backend/validator.py)
   │     ├── [Math Check]      Itemized sum == total_budget <= requested budget
   │     ├── [Schedule Check]  Strict 24h HH:MM format, end > start, zero overlaps
   │     └── [Logistics Check] Non-zero food/catering required when guests >= 20
   └── Qualitative LLM Audit (google-genai structured output)
         └── [AI Critique]     Pricing realism, buffers, AV/Wi-Fi, staffing, waste/cleanup
   │
   ├── Issues found & revisions < 2 ──► revision_triggered ──► Workhorse revises draft
   └── Approved (or max 2 revisions) ──► final_plan + Readiness Score (0–100)
```

### The Three Agents
- **Mastermind (`run_mastermind`):** Lead event strategist. Analyzes event constraints, per-guest budget density, and realistic Indian market pricing (`₹ INR`) or international pricing (`$ USD`), producing a structured `MastermindBrief` with hard constraints, operational subtasks, and cost-saving levers.
- **Workhorse (`run_workhorse`):** Execution planner. Generates a strict JSON `EventPlan` via Pydantic structured outputs containing a 24-hour `HH:MM` schedule, itemized budget split, and owner-assigned checklist—and revises drafts whenever Devil's Advocate flags issues.
- **Hybrid Devil's Advocate (`run_devils_advocate`):** Combines deterministic Python validators (`backend/validator.py` for budget math, 24h `HH:MM` schedule overlaps, and catering checks) with qualitative `[AI Critique]` risk audits, looping up to **2 revisions** (3 total attempts) until approved.

---

## Key v2 Features

- **Real-Time SSE Pipeline & Animations:** Streams `agent_start`, `agent_output`, `critique`, `revision_triggered`, and `final_plan` events over `POST /api/plan` with Framer Motion pipeline animations and live agent telemetry.
- **Deterministic Readiness Score (0–100):** `compute_readiness_score` scores every draft across budget accuracy (30 pts), contingency reserve (10 pts), schedule validity & phase coverage (35 pts), and checklist/logistics completeness (25 pts), displaying the live progression (`Draft 1 → Final`).
- **Compare Draft 1 vs. Final:** Side-by-side diff view (`DraftComparison.tsx`) highlighting resolved critique issues, schedule slot changes, budget adjustments, and Readiness Score delta.
- **SVG Budget Breakdown Chart:** Interactive donut visualization (`BudgetDonutChart.tsx`) breaking down category spend alongside itemized line items and budget utilization metrics.
- **India-First `₹ INR` + `$ USD` Currency Toggle:** Native Indian 3-2-2 digit formatting (`₹1,50,000`) and Indian market presets (*College Tech Workshop*, *Startup Product Launch Mixer*), with one-click toggle to `$ USD`.
- **Instant Exports & Interactive Checklist:** One-click **`.ics` Calendar** export, **`.csv` Budget** spreadsheet export, Markdown copy, and an interactive execution checklist.
- **Resilient Rate-Limit & Preset Fallback:** Retries transient Gemini API errors with exponential backoff, automatically falls back from `gemini-3.5-flash-lite` to `gemini-3.1-flash-lite`, and degrades gracefully to cached preset SSE streams if the API key is missing or quota-limited.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Backend** | FastAPI, Python 3.12, Uvicorn, Pydantic v2 |
| **AI & Orchestration** | `google-genai` (`gemini-3.5-flash-lite` primary, `gemini-3.1-flash-lite` fallback) |
| **Frontend** | React 19, TypeScript, Vite 6, Tailwind CSS v4, Framer Motion, Lucide Icons |
| **Testing** | Pytest, FastAPI `TestClient` |
| **Deployment** | Multi-stage `Dockerfile` (Node 22 Alpine + Python 3.12 Slim) on Render |

---

## Prompt Engineering & System Design

All agent system instructions, structured Pydantic schemas, hybrid validation rules, and SSE event contracts are documented in [`PROMPTS.md`](./PROMPTS.md).

---

## Project Structure

```text
.
├── backend/
│   ├── agents.py          # Mastermind, Workhorse, Devil's Advocate & retry/fallback loop
│   ├── main.py            # FastAPI app, /api/health, /api/plan SSE endpoint & SPA serving
│   ├── presets.py         # Cached multi-iteration fallback SSE streams
│   ├── schemas.py         # Pydantic models (EventRequest, EventPlan, Critique, etc.)
│   ├── validator.py       # Deterministic math/schedule/logistics checks & Readiness Score
│   └── requirements.txt
├── frontend/
│   ├── src/               # React + TypeScript + Framer Motion UI components
│   └── package.json
├── tests/
│   └── test_smoke.py      # Deterministic validator, API, and SSE smoke tests
├── Dockerfile             # Multi-stage production build for Render
├── PROMPTS.md             # Full system prompts & architecture reference
└── .env.example
```

---

## Local Setup & Running

### 1. Configure Environment Variables
```bash
cp .env.example .env
```
Edit `.env` and set your `GEMINI_API_KEY` (optional—without a key, the backend cleanly falls back to cached preset SSE streams).

### 2. Install Backend Dependencies
```bash
python -m venv .venv
# Windows (PowerShell): .venv\Scripts\Activate.ps1
# macOS/Linux:          source .venv/bin/activate
pip install -r backend/requirements.txt
```

### 3. Build the Frontend
```bash
cd frontend
npm install
npm run build
cd ..
```

### 4. Start the Server
```bash
uvicorn backend.main:app --host 0.0.0.0 --port 7860
```
Open [http://localhost:7860](http://localhost:7860) in your browser.

### 5. Run Smoke Tests
```bash
pytest
```
