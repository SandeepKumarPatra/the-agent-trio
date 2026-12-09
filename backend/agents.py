from __future__ import annotations

import json
import os
import time
from collections.abc import Generator
from typing import Any, TypeVar

from google import genai
from google.genai import errors, types
from pydantic import BaseModel

from backend.schemas import (
    Critique,
    EventPlan,
    EventRequest,
    MastermindBrief,
    QualitativeAudit,
)
from backend.validator import compute_readiness_score, format_currency, validate_plan

T = TypeVar("T", bound=BaseModel)

MAX_RETRIES = 3
BASE_BACKOFF_SECONDS = 1.0
MAX_REVISIONS = 2


def _get_models() -> tuple[str, str]:
    primary = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip() or "gemini-3.5-flash-lite"
    fallback = (
        os.getenv("GEMINI_FALLBACK_MODEL", "gemini-3.1-flash-lite").strip() or "gemini-3.1-flash-lite"
    )
    return primary, fallback


def _is_rate_limit_error(exc: Exception) -> bool:
    if isinstance(exc, errors.APIError):
        if exc.code == 429:
            return True
        status = (exc.status or "").upper()
        if "RESOURCE_EXHAUSTED" in status:
            return True
    msg = str(exc).lower()
    return any(token in msg for token in ("429", "rate limit", "rate_limit", "resource_exhausted", "quota"))


def _is_transient_error(exc: Exception) -> bool:
    if _is_rate_limit_error(exc):
        return True
    if isinstance(exc, errors.ServerError):
        return True
    if isinstance(exc, errors.APIError) and exc.code in {408, 500, 502, 503, 504}:
        return True
    return False


def _get_market_context(req: EventRequest) -> str:
    """Return currency- and market-specific pricing and logistics guidance."""
    if req.currency == "INR":
        return (
            "Indian Market Pricing & Event Norms (Currency: INR / ₹):\n"
            "- ALL costs MUST be realistic local Indian prices in INR (never use inflated USD/US labor rates).\n"
            "- Venue benchmarks: college/university auditorium or seminar hall (₹0–₹6,000 campus rate or ₹6,000–₹15,000 external); "
            "coworking/incubator event space or boutique hall for mixers (₹12,000–₹25,000).\n"
            "- Catering benchmarks: morning/evening chai or filter coffee with samosa/poha/snacks (₹40–₹90/guest); "
            "packed veg lunch box, thali, or biryani tiffin (₹150–₹280/guest); "
            "mixer high-tea/starters & mocktails/buffet dinner (₹350–₹650/guest); packaged drinking water (₹15–₹25/guest).\n"
            "- AV & Tech benchmarks: projector, screen, 2–4 cordless/collar mics & basic PA rental (₹2,500–₹6,000/day); "
            "extension boards/spike busters & backup Wi-Fi hotspot (₹500–₹1,500).\n"
            "- Print, Branding & Certificates: roll-up standees (₹900–₹1,500 each), flex backdrop banner (₹1,200–₹2,500), "
            "ID badges/lanyards (₹25–₹50/guest), e-certificates or printed certificates (₹0–₹25/guest).\n"
            "- Staffing & Speakers: student volunteer stipends/kit (₹300–₹600/volunteer), local coordinator/emcee/photographer "
            "(₹2,000–₹6,000), local speaker transit/memento/honorarium (₹1,500–₹5,000).\n"
            "- Contingency Reserve: ALWAYS include a dedicated Contingency/Emergency Reserve line item (at least 3–5% of budget)."
        )

    return (
        "US Market Pricing & Event Norms (Currency: USD / $):\n"
        "- ALL costs MUST be realistic local US market prices in USD.\n"
        "- Include realistic venue rental, catering/refreshments appropriate to the per-guest budget, "
        "AV/power/Wi-Fi setup, signage/badges, staffing/honoraria, and a dedicated 3–5% Contingency Reserve."
    )


def _call_model_with_retries(
    client: genai.Client,
    model: str,
    system_instruction: str,
    prompt: str,
    response_model: type[T],
    temperature: float,
) -> T:
    config = types.GenerateContentConfig(
        system_instruction=system_instruction,
        temperature=temperature,
        response_mime_type="application/json",
        response_schema=response_model,
    )

    last_exc: Exception | None = None
    for attempt in range(MAX_RETRIES + 1):
        try:
            response = client.models.generate_content(
                model=model,
                contents=prompt,
                config=config,
            )
            if isinstance(response.parsed, response_model):
                return response.parsed
            if response.parsed is not None:
                return response_model.model_validate(response.parsed)
            if response.text:
                return response_model.model_validate_json(response.text)
            raise ValueError(f"Model '{model}' returned an empty response.")
        except Exception as exc:
            last_exc = exc
            if attempt < MAX_RETRIES and _is_transient_error(exc):
                delay = BASE_BACKOFF_SECONDS * (2**attempt)
                time.sleep(delay)
                continue
            raise

    assert last_exc is not None
    raise last_exc


def _generate_structured(
    client: genai.Client,
    system_instruction: str,
    prompt: str,
    response_model: type[T],
    temperature: float = 0.2,
) -> T:
    primary_model, fallback_model = _get_models()
    try:
        return _call_model_with_retries(
            client=client,
            model=primary_model,
            system_instruction=system_instruction,
            prompt=prompt,
            response_model=response_model,
            temperature=temperature,
        )
    except Exception as exc:
        if _is_rate_limit_error(exc) and fallback_model != primary_model:
            return _call_model_with_retries(
                client=client,
                model=fallback_model,
                system_instruction=system_instruction,
                prompt=prompt,
                response_model=response_model,
                temperature=temperature,
            )
        raise


def run_mastermind(client: genai.Client, req: EventRequest) -> MastermindBrief:
    """Break the event request into concrete constraints, subtasks, and budget guidance."""
    system_instruction = (
        "You are Mastermind, the lead event strategist in The Agent Trio. "
        "Your job is to decompose an event request into strict, actionable constraints, "
        "operational subtasks, and realistic local-market budget allocation guidance so an execution planner "
        "can build a complete schedule, budget, and checklist without missing hidden logistics."
    )
    per_guest = req.budget / max(req.guests, 1)
    formatted_budget = format_currency(req.budget, req.currency)
    formatted_per_guest = format_currency(per_guest, req.currency)
    market_context = _get_market_context(req)

    prompt = (
        f"Analyze this event request and produce concrete planning constraints and subtasks:\n"
        f"- Event Type: {req.event_type}\n"
        f"- Date: {req.date}\n"
        f"- Currency: {req.currency}\n"
        f"- Total Budget Cap: {formatted_budget} ({req.budget:.2f} {req.currency})\n"
        f"- Expected Guests: {req.guests}\n"
        f"- Implied Budget Per Guest: {formatted_per_guest} ({per_guest:.2f} {req.currency})\n\n"
        f"{market_context}\n\n"
        "Include hard constraints for:\n"
        "1. Strict 24-hour HH:MM non-overlapping schedule slots (including setup, registration, breaks, teardown).\n"
        "2. Budget items whose exact sum equals total_budget, does not exceed the budget cap, and includes a >= 3% contingency reserve.\n"
        "3. Logistics requirements (e.g., food/refreshments if guests >= 20, AV/power/seating, check-in, staffing).\n"
        "4. Market-realistic cost-saving strategies in the target currency if the per-guest budget is tight."
    )
    return _generate_structured(
        client=client,
        system_instruction=system_instruction,
        prompt=prompt,
        response_model=MastermindBrief,
        temperature=0.2,
    )


def run_workhorse(
    client: genai.Client,
    req: EventRequest,
    brief: MastermindBrief,
    previous_plan: EventPlan | None = None,
    issues: list[str] | None = None,
) -> EventPlan:
    """Generate or revise a complete structured EventPlan."""
    system_instruction = (
        "You are Workhorse, the execution planner in The Agent Trio. "
        "Generate a complete, realistic, and internally consistent EventPlan. "
        "Rules you MUST obey:\n"
        "- All schedule start_time and end_time values MUST be strict 24h HH:MM (e.g., 08:30, 14:00) with end_time > start_time and zero overlaps.\n"
        "- Schedule MUST cover setup/load-in, registration/check-in, breaks/meals, and teardown/pack-out.\n"
        "- total_budget MUST equal the exact sum of all budget_items[].cost and MUST be <= requested budget.\n"
        "- All budget_items costs MUST match the requested currency and local market norms.\n"
        "- Include a dedicated non-zero Contingency/Reserve line item (>= 3% of budget).\n"
        "- If guests >= 20, include at least one non-zero food/refreshment/catering budget item.\n"
        "- Every checklist item must have a concrete task and clear owner, with done=false."
    )

    brief_json = json.dumps(brief.model_dump(), indent=2)
    formatted_budget = format_currency(req.budget, req.currency)
    market_context = _get_market_context(req)
    base_context = (
        f"Event Request:\n"
        f"- event_type: {req.event_type}\n"
        f"- date: {req.date}\n"
        f"- currency: {req.currency}\n"
        f"- budget: {formatted_budget} ({req.budget:.2f} {req.currency})\n"
        f"- guests: {req.guests}\n\n"
        f"{market_context}\n\n"
        f"Mastermind Brief:\n{brief_json}\n"
    )

    if previous_plan is not None and issues:
        issues_text = "\n".join(f"- {issue}" for issue in issues)
        prev_json = json.dumps(previous_plan.model_dump(), indent=2)
        prompt = (
            f"{base_context}\n"
            f"Your previous draft had the following issues flagged by Devil's Advocate:\n"
            f"{issues_text}\n\n"
            f"Previous Plan:\n{prev_json}\n\n"
            "Produce a REVISED EventPlan that resolves EVERY listed issue cleanly while keeping "
            "all costs realistic for the guest count, currency market, and within the budget cap."
        )
    else:
        prompt = (
            f"{base_context}\n"
            "Create the full initial EventPlan covering schedule, itemized budget_items, "
            "exact total_budget, and actionable checklist."
        )

    return _generate_structured(
        client=client,
        system_instruction=system_instruction,
        prompt=prompt,
        response_model=EventPlan,
        temperature=0.3,
    )


def _normalize_ai_issues(raw_issues: list[str]) -> list[str]:
    normalized: list[str] = []
    seen: set[str] = set()
    for issue in raw_issues:
        cleaned = issue.strip()
        if not cleaned:
            continue
        if not cleaned.startswith("[AI Critique]"):
            cleaned = f"[AI Critique] {cleaned}"
        if cleaned not in seen:
            seen.add(cleaned)
            normalized.append(cleaned)
    return normalized


def run_devils_advocate(
    client: genai.Client,
    req: EventRequest,
    brief: MastermindBrief,
    plan: EventPlan,
) -> tuple[Critique, list[str], list[str]]:
    """Run deterministic validator checks first, then audit qualitative risks via LLM."""
    deterministic_issues = validate_plan(plan, req)
    market_context = _get_market_context(req)
    formatted_budget = format_currency(req.budget, req.currency)

    system_instruction = (
        "You are Devil's Advocate, a rigorous event risk auditor in The Agent Trio. "
        "Your job is to stress-test the EventPlan against the EventRequest and MastermindBrief "
        "and expose genuine qualitative, operational, or financial realism risks for the target currency market.\n"
        "Focus on:\n"
        "- Unrealistic per-guest food/venue/AV/staffing pricing for the headcount and currency "
        "(e.g., flag USD-level labor rates if currency is INR, or under-budgeted catering).\n"
        "- Missing critical logistics (setup/teardown buffers, registration/check-in, AV testing, "
        "signage/standees, Wi-Fi/power strips for tech events, contingency/emergency reserve >= 3%, waste/cleanup).\n"
        "- Unrealistic schedule transitions, missing breaks/refreshments, or under-staffed checklist owners.\n"
        "Only report concrete, actionable flaws (do not invent nitpicks if the plan is genuinely solid). "
        "Prefix every issue with '[AI Critique] '."
    )

    plan_json = json.dumps(plan.model_dump(), indent=2)
    brief_json = json.dumps(brief.model_dump(), indent=2)
    det_text = (
        "\n".join(f"- {issue}" for issue in deterministic_issues)
        if deterministic_issues
        else "None (passed all deterministic checks)."
    )

    prompt = (
        f"Event Request:\n"
        f"- event_type: {req.event_type}\n"
        f"- date: {req.date}\n"
        f"- currency: {req.currency}\n"
        f"- budget: {formatted_budget} ({req.budget:.2f} {req.currency})\n"
        f"- guests: {req.guests}\n\n"
        f"{market_context}\n\n"
        f"Mastermind Brief:\n{brief_json}\n\n"
        f"Deterministic Validator Issues Already Found:\n{det_text}\n\n"
        f"Proposed EventPlan:\n{plan_json}\n\n"
        "Audit this EventPlan for qualitative risks not already covered by the deterministic checks. "
        "Return an empty issues list ONLY if the plan is operationally sound and financially realistic."
    )

    audit = _generate_structured(
        client=client,
        system_instruction=system_instruction,
        prompt=prompt,
        response_model=QualitativeAudit,
        temperature=0.2,
    )
    ai_issues = _normalize_ai_issues(audit.issues)
    merged_issues = deterministic_issues + ai_issues
    critique = Critique(approved=(len(merged_issues) == 0), issues=merged_issues)
    return critique, deterministic_issues, ai_issues


def run_event_planner(
    req: EventRequest,
    max_revisions: int = MAX_REVISIONS,
    client: genai.Client | None = None,
) -> Generator[dict[str, Any], None, None]:
    """Orchestrate Mastermind -> Workhorse -> Devil's Advocate loop, yielding SSE-ready dicts."""
    if client is None:
        api_key = os.getenv("GEMINI_API_KEY")
        client = genai.Client(api_key=api_key) if api_key else genai.Client()

    formatted_budget = format_currency(req.budget, req.currency)
    yield {
        "event": "agent_start",
        "agent": "Mastermind",
        "iteration": 0,
        "message": f"Analyzing constraints for {req.event_type} ({req.guests} guests, budget {formatted_budget}).",
    }
    brief = run_mastermind(client, req)
    yield {
        "event": "agent_output",
        "agent": "Mastermind",
        "iteration": 0,
        "data": brief.model_dump(),
    }

    plan: EventPlan | None = None
    initial_plan: EventPlan | None = None
    critique: Critique | None = None
    previous_issues: list[str] | None = None
    score_progression: list[int] = []
    final_iteration = 0

    for iteration in range(max_revisions + 1):
        final_iteration = iteration
        action_label = "Generating initial plan" if iteration == 0 else f"Revising plan (revision {iteration}/{max_revisions})"
        yield {
            "event": "agent_start",
            "agent": "Workhorse",
            "iteration": iteration,
            "message": f"{action_label} for {req.event_type}.",
        }
        plan = run_workhorse(
            client=client,
            req=req,
            brief=brief,
            previous_plan=plan,
            issues=previous_issues,
        )
        if initial_plan is None:
            initial_plan = plan

        plan_dict = plan.model_dump()
        workhorse_det_issues = validate_plan(plan, req)
        workhorse_score = compute_readiness_score(plan, req, workhorse_det_issues)
        yield {
            "event": "agent_output",
            "agent": "Workhorse",
            "iteration": iteration,
            "data": plan_dict,
            "plan": plan_dict,
            "readiness_score": workhorse_score,
        }

        yield {
            "event": "agent_start",
            "agent": "Devil's Advocate",
            "iteration": iteration,
            "message": f"Auditing plan (iteration {iteration}) with deterministic checks and AI critique.",
        }
        critique, deterministic_issues, ai_issues = run_devils_advocate(
            client=client,
            req=req,
            brief=brief,
            plan=plan,
        )
        critique_score = compute_readiness_score(plan, req, critique.issues)
        score_progression.append(critique_score)
        yield {
            "event": "critique",
            "agent": "Devil's Advocate",
            "iteration": iteration,
            "data": critique.model_dump(),
            "deterministic_issues": deterministic_issues,
            "ai_issues": ai_issues,
            "readiness_score": critique_score,
            "plan": plan_dict,
        }

        if critique.approved or iteration >= max_revisions:
            break

        previous_issues = critique.issues
        yield {
            "event": "revision_triggered",
            "iteration": iteration,
            "next_iteration": iteration + 1,
            "issues": critique.issues,
            "message": f"Found {len(critique.issues)} issue(s); sending back to Workhorse for revision {iteration + 1}.",
        }

    assert plan is not None and critique is not None and initial_plan is not None and score_progression
    yield {
        "event": "final_plan",
        "approved": critique.approved,
        "iterations": final_iteration + 1,
        "revisions_used": final_iteration,
        "plan": plan.model_dump(),
        "initial_plan": initial_plan.model_dump(),
        "critique": critique.model_dump(),
        "score_progression": score_progression,
        "readiness_score": score_progression[-1],
    }
