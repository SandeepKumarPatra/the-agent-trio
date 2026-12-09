# The Agent Trio — System Prompts & Architecture

This document records the exact system prompts and orchestration architecture used by **The Agent Trio** AI Event Planner (`backend/agents.py`, `backend/validator.py`, `backend/presets.py`, and `backend/main.py`).

---

## 1. Agent System Prompts (from `backend/agents.py`)

### 1.1 Mastermind (`run_mastermind`)
- **Role:** Lead event strategist. Decomposes the user's `EventRequest` (`event_type`, `date`, `budget`, `guests`) into a structured `MastermindBrief` (`summary`, `constraints`, `subtasks`, `budget_guidance`).
- **Temperature:** `0.2`
- **Response Schema:** `MastermindBrief`
- **System Instruction:**
```text
You are Mastermind, the lead event strategist in The Agent Trio. Your job is to decompose an event request into strict, actionable constraints, operational subtasks, and realistic budget allocation guidance so an execution planner can build a complete schedule, budget, and checklist without missing hidden logistics.
```
- **User Prompt Focus:** Computes implied budget per guest (`budget / max(guests, 1)`) and enforces hard constraints for strict 24h `HH:MM` non-overlapping slots (setup, registration, breaks, teardown), exact `total_budget` sum matching, logistics requirements (such as catering if `guests >= 20`, AV/seating, check-in, staffing), and cost-saving strategies for tight per-guest budgets.

---

### 1.2 Workhorse (`run_workhorse`)
- **Role:** Execution planner. Generates the initial `EventPlan` (`schedule`, `budget_items`, `total_budget`, `checklist`) and produces revised `EventPlan` drafts when Devil's Advocate returns issues.
- **Temperature:** `0.3`
- **Response Schema:** `EventPlan`
- **System Instruction:**
```text
You are Workhorse, the execution planner in The Agent Trio. Generate a complete, realistic, and internally consistent EventPlan. Rules you MUST obey:
- All schedule start_time and end_time values MUST be strict 24h HH:MM (e.g., 08:30, 14:00) with end_time > start_time and zero overlaps.
- total_budget MUST equal the exact sum of all budget_items[].cost and MUST be <= requested budget.
- If guests >= 20, include at least one non-zero food/refreshment/catering budget item.
- Every checklist item must have a concrete task and clear owner, with done=false.
```
- **Revision Behavior:** On `iteration > 0`, receives `previous_plan` JSON plus the full list of `[Math Check]`, `[Schedule Check]`, `[Logistics Check]`, and `[AI Critique]` issues flagged by Devil's Advocate, and must resolve every listed issue within the budget cap.

---

### 1.3 Devil's Advocate (`run_devils_advocate`)
- **Role:** Hybrid deterministic + LLM risk auditor. First runs `validate_plan(plan, req)` from `backend/validator.py`, then invokes the LLM for qualitative/operational risk auditing (`QualitativeAudit`).
- **Temperature:** `0.2`
- **Response Schema:** `QualitativeAudit`
- **System Instruction:**
```text
You are Devil's Advocate, a rigorous event risk auditor in The Agent Trio. Your job is to stress-test the EventPlan against the EventRequest and MastermindBrief and expose genuine qualitative, operational, or financial realism risks.
Focus on:
- Unrealistic per-guest food/venue/AV pricing for the headcount.
- Missing critical logistics (setup/teardown buffers, registration/check-in, AV testing, signage, Wi-Fi/power for tech events, contingency/emergency buffer, waste/cleanup).
- Unrealistic schedule transitions, missing breaks, or under-staffed checklist owners.
Only report concrete, actionable flaws (do not invent nitpicks if the plan is genuinely solid). Prefix every issue with '[AI Critique] '.
```
- **Issue Normalization:** `_normalize_ai_issues` strips whitespace, guarantees every LLM issue is prefixed with `[AI Critique] `, deduplicates, and merges `deterministic_issues + ai_issues` into `Critique(approved=(len(merged_issues) == 0), issues=merged_issues)`.

---

## 2. System Architecture

### 2.1 Hybrid Validation (Deterministic Python + LLM Critique)
Before the LLM audit runs, `backend/validator.py` executes three deterministic checks on every `EventPlan`:
1. **`check_budget_math` (`[Math Check]`):** Rejects negative item costs or negative `total_budget`, verifies `sum(budget_items[].cost)` equals `total_budget` (within `0.01`), and ensures the sum does not exceed `req.budget`.
2. **`check_schedule_overlaps` (`[Schedule Check]`):** Enforces strict 24-hour `HH:MM` timestamps (`^([01]\d|2[0-3]):([0-5]\d)$`), verifies `end_time > start_time`, and detects any overlapping intervals after sorting.
3. **`check_logistics_sanity` (`[Logistics Check]`):** Requires at least one non-zero catering/food/refreshment/beverage budget line item whenever `req.guests >= 20`.

### 2.2 Critique & Revision Loop (`run_event_planner`)
1. **Mastermind** runs once (`iteration = 0`) to establish `MastermindBrief`.
2. **Workhorse** generates draft `EventPlan` (`iteration = 0`).
3. **Devil's Advocate** runs deterministic validation + LLM `QualitativeAudit`.
4. If `critique.approved` is `False` and `iteration < MAX_REVISIONS` (`2`), `revision_triggered` is emitted and Workhorse revises the draft with full feedback (up to 3 total attempts: initial + 2 revisions).
5. Once approved or `MAX_REVISIONS` is reached, `final_plan` is emitted with `approved`, `iterations`, `revisions_used`, `plan`, and `critique`.

### 2.3 Real-Time SSE Streaming (`backend/main.py`)
`POST /api/plan` streams `text/event-stream` frames (`event: <name>\ndata: <json>\n\n` with `Cache-Control: no-cache` and `X-Accel-Buffering: no`) for:
- `agent_start`
- `agent_output`
- `critique`
- `revision_triggered`
- `final_plan`

### 2.4 Model Retries & Rate-Limit Fallback (`backend/agents.py` & `backend/presets.py`)
- **Per-call retries:** `_call_model_with_retries` retries transient/rate-limit errors (`429`, `RESOURCE_EXHAUSTED`, `408`, `500`, `502`, `503`, `504`) up to `MAX_RETRIES = 3` with exponential backoff (`1s`, `2s`, `4s`).
- **Model fallback:** `_generate_structured` falls back from `GEMINI_MODEL` (`gemini-3.5-flash-lite`) to `GEMINI_FALLBACK_MODEL` (`gemini-3.1-flash-lite`) on rate-limit errors.
- **Cached preset stream fallback:** If `run_event_planner` raises an API rate-limit, quota, transient, network, or missing/invalid key error before emitting `final_plan`, `backend/main.py` seamlessly switches to `get_fallback_stream(req)` in `backend/presets.py` using cached presets (*College Tech Workshop* with full 2-iteration revision demo and *Startup Product Launch Mixer*), marking events with `"fallback": True`.
