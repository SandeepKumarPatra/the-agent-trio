from __future__ import annotations

from collections.abc import Generator
from typing import Any

from backend.schemas import (
    BudgetItem,
    ChecklistItem,
    Critique,
    EventPlan,
    EventRequest,
    MastermindBrief,
    ScheduleItem,
)
from backend.validator import compute_readiness_score, format_currency, validate_plan

# ---------------------------------------------------------------------------
# Preset A: College Tech Workshop (INR 25,000 tight budget; 2-iteration loop)
# ---------------------------------------------------------------------------

COLLEGE_TECH_WORKSHOP_REQUEST = EventRequest(
    event_type="College Tech Workshop",
    date="2026-12-20",
    budget=25000.0,
    guests=100,
    currency="INR",
)

_WORKSHOP_BRIEF = MastermindBrief(
    summary=(
        "Organize a full-day, hands-on College Tech Workshop for 100 attendees on 2026-12-20 "
        "within a tight ₹25,000 cap (₹250/guest), prioritizing reliable campus Wi-Fi/power strips, "
        "economical Indian catering (chai, samosa, veg lunch boxes), and zero-overlap pacing."
    ),
    constraints=[
        "Total budget_items sum must equal total_budget and must not exceed ₹25,000 (25000.00 INR).",
        "All schedule slots must use strict 24h HH:MM format with zero overlaps, including setup, check-in, breaks, and teardown.",
        "Include dedicated non-zero Indian catering for 100 attendees (morning chai & samosa, veg lunch boxes, evening tea/biscuits).",
        "Provision high-density Wi-Fi, 25 surge-protected spike busters, and AV soundcheck before doors open.",
        "Reserve at least 3% (₹750–₹1,000) in a dedicated Contingency line item.",
    ],
    subtasks=[
        "Book college engineering auditorium and seminar atrium with projector, 4 cordless mics, and campus Wi-Fi.",
        "Arrange bulk local campus catering (morning chai & samosa, 100 veg lunch boxes, evening chai) under ₹10,000.",
        "Schedule keynote, two hands-on coding labs, lunch networking, team demos/certificates, and teardown.",
        "Assign student leads for dual-lane QR check-in, spike-buster power layout, TA mentoring, and cleanup.",
    ],
    budget_guidance=[
        "Use internal college auditorium and campus AV rates to keep Venue + AV under ₹8,500.",
        "Use local canteen/tiffin bulk rates (~₹95/guest) for morning chai/samosa, veg lunch boxes, and evening chai.",
        "Avoid expensive custom T-shirts; use lanyard badges, 2 roll-up standees, printed certificates, and preserve ₹1,000 contingency.",
    ],
)

_WORKSHOP_DRAFT_PLAN = EventPlan(
    schedule=[
        ScheduleItem(
            start_time="08:00",
            end_time="08:45",
            title="Venue & AV Setup",
            notes="Set up auditorium projector and wireless microphones.",
        ),
        ScheduleItem(
            start_time="08:45",
            end_time="09:00",
            title="Attendee Registration",
            notes="Single check-in desk for 100 students before keynote.",
        ),
        ScheduleItem(
            start_time="09:00",
            end_time="09:45",
            title="Opening Keynote: Applied AI Systems",
            notes="Welcome remarks and workshop overview.",
        ),
        ScheduleItem(
            start_time="09:45",
            end_time="12:15",
            title="Hands-On Lab 1: Multi-Agent Workflows",
            notes="Students build starter workflows on personal laptops.",
        ),
        ScheduleItem(
            start_time="12:15",
            end_time="13:15",
            title="Midday Break & Networking",
            notes="Open networking hour in the college atrium.",
        ),
        ScheduleItem(
            start_time="13:15",
            end_time="15:45",
            title="Hands-On Lab 2: Full-Stack Deployment",
            notes="Guided deployment lab with mentor office hours.",
        ),
        ScheduleItem(
            start_time="15:45",
            end_time="16:45",
            title="Team Demo Showcase & Q&A",
            notes="Student teams share live demos and take audience questions.",
        ),
        ScheduleItem(
            start_time="16:45",
            end_time="17:30",
            title="Closing Remarks & Teardown",
            notes="Wrap-up survey and pack AV gear.",
        ),
    ],
    budget_items=[
        BudgetItem(category="Venue", item="College Auditorium Hall Rental (Full Day)", cost=6000.0),
        BudgetItem(category="AV", item="Projector, 2 Cordless Mics & PA System Rental", cost=4500.0),
        BudgetItem(category="Speakers", item="Guest Speaker Travel & Memento Honorarium", cost=4500.0),
        BudgetItem(category="Swag", item="Custom Workshop T-Shirts & Branded Notebooks (100x)", cost=7500.0),
        BudgetItem(category="Branding", item="Stage Flex Backdrop, 2 Standees & Posters", cost=2600.0),
        BudgetItem(category="Operations", item="Badges, Printed Certificates & Desk Stationery", cost=1500.0),
    ],
    total_budget=26600.0,
    checklist=[
        ChecklistItem(task="Confirm auditorium booking and PA system rental", owner="Logistics Lead", done=False),
        ChecklistItem(task="Coordinate speaker slide decks and lab GitHub repos", owner="Program Lead", done=False),
        ChecklistItem(task="Order custom workshop T-shirts and attendee badges", owner="Marketing Coordinator", done=False),
        ChecklistItem(task="Print directional signage for check-in desk", owner="Volunteer Lead", done=False),
    ],
)

_WORKSHOP_DRAFT_AI_ISSUES = [
    "[AI Critique] Only 15 minutes (08:45-09:00) is allocated for registering 100 attendees with laptops; expand check-in to 35 minutes with dual lanes to prevent lobby queues.",
    "[AI Critique] Hands-on coding labs for 100 laptops lack surge-protected spike busters, campus Wi-Fi load testing, and an afternoon chai & samosa break.",
    "[AI Critique] Custom T-shirts (₹7,500) push the plan over budget and crowd out essential morning chai/samosa, veg lunch boxes, and a contingency reserve; replace with lanyards and certificates.",
]

_WORKSHOP_FINAL_PLAN = EventPlan(
    schedule=[
        ScheduleItem(
            start_time="08:00",
            end_time="08:45",
            title="Venue, Spike-Buster Power & Wi-Fi Stress Test",
            notes="Lay 25 surge-protected spike busters across rows, test 100-device campus Wi-Fi load, and check projector plus 4 cordless mics.",
        ),
        ScheduleItem(
            start_time="08:45",
            end_time="09:20",
            title="Dual-Lane Check-In & Morning Chai/Samosa",
            notes="Two-lane QR registration desk for 100 students with hot masala chai, samosas, and packaged water.",
        ),
        ScheduleItem(
            start_time="09:20",
            end_time="10:00",
            title="Opening Keynote: Applied AI Architecture",
            notes="Welcome remarks, workshop goals, and live multi-agent architecture walkthrough.",
        ),
        ScheduleItem(
            start_time="10:00",
            end_time="12:30",
            title="Hands-On Lab 1: Multi-Agent Workflows",
            notes="Guided coding session with 6 student volunteers assisting attendees on starter repos.",
        ),
        ScheduleItem(
            start_time="12:30",
            end_time="13:30",
            title="Veg Lunch Boxes & Peer Networking",
            notes="Packed hot veg lunch boxes (roti, paneer sabzi, dal, jeera rice, sweet) served in the seminar atrium.",
        ),
        ScheduleItem(
            start_time="13:30",
            end_time="15:30",
            title="Hands-On Lab 2: Tooling, Validators & Deployment",
            notes="Pair-programming lab focused on deterministic validators and live API streaming.",
        ),
        ScheduleItem(
            start_time="15:30",
            end_time="15:50",
            title="Evening Chai & Snacks Break",
            notes="Hot chai, filter coffee, and biscuits/namkeen to recharge before team demos.",
        ),
        ScheduleItem(
            start_time="15:50",
            end_time="16:50",
            title="Team Lightning Demos & Certificate Distribution",
            notes="Selected student teams present 4-minute prototypes followed by printed/e-certificate distribution.",
        ),
        ScheduleItem(
            start_time="16:50",
            end_time="17:30",
            title="Venue Teardown & Equipment Return",
            notes="Collect spike busters, clear catering waste, return AV gear, and sign off with auditorium caretaker.",
        ),
    ],
    budget_items=[
        BudgetItem(category="Venue", item="College Auditorium & Seminar Atrium (Full Day Campus Booking)", cost=4500.0),
        BudgetItem(category="AV & Power", item="Projector, 4 Cordless Mics, PA System & 25 Spike Busters", cost=3500.0),
        BudgetItem(category="Catering", item="Morning Chai & Samosa, Veg Lunch Boxes & Evening Chai (100 Pax)", cost=9500.0),
        BudgetItem(category="Speakers", item="Guest Speaker Local Transit, Memento & Honorarium", cost=3000.0),
        BudgetItem(category="Print & Certificates", item="2 Roll-up Standees, Lanyard Badges & Printed Certificates", cost=2000.0),
        BudgetItem(category="Operations", item="Student Volunteer Stipends & Registration Desk Kit", cost=1250.0),
        BudgetItem(category="Contingency", item="On-Site Emergency & Extra Refreshments Reserve", cost=1000.0),
    ],
    total_budget=24750.0,
    checklist=[
        ChecklistItem(task="Confirm college auditorium slot and campus IT Wi-Fi load-test ticket", owner="Logistics Lead", done=False),
        ChecklistItem(task="Lock canteen catering count for 100 pax (chai/samosa + veg lunch boxes)", owner="Catering Coordinator", done=False),
        ChecklistItem(task="Arrange 25 spike busters, extension cords, and gaffer tape for lab seating", owner="AV & Tech Lead", done=False),
        ChecklistItem(task="Publish workshop GitHub repo and pre-event setup guide to registrants", owner="Program Lead", done=False),
        ChecklistItem(task="Prepare dual-lane QR check-in sheets, badges, and printed certificates", owner="Registration Lead", done=False),
        ChecklistItem(task="Brief 6 student volunteers for roaming debugging and crowd flow", owner="Volunteer Coordinator", done=False),
        ChecklistItem(task="Place 2 roll-up standees and directional signage at college gate and atrium", owner="Operations Lead", done=False),
        ChecklistItem(task="Complete 16:50 teardown checklist and return rented AV/power gear", owner="Logistics Lead", done=False),
    ],
)

# ---------------------------------------------------------------------------
# Preset B: Startup Demo Day Mixer (INR 60,000 budget; clean first-pass approval)
# ---------------------------------------------------------------------------

STARTUP_MIXER_REQUEST = EventRequest(
    event_type="Startup Demo Day Mixer",
    date="2026-12-28",
    budget=60000.0,
    guests=60,
    currency="INR",
)

_MIXER_BRIEF = MastermindBrief(
    summary=(
        "Deliver a crisp evening Startup Demo Day Mixer for 60 founders, angel investors, "
        "and ecosystem partners on 2026-12-28 within ₹60,000 (₹1,000/guest), centering on "
        "live startup demos, curated Indian hospitality, and reliable AV."
    ),
    constraints=[
        "Total budget_items sum must equal total_budget and stay within ₹60,000 (60000.00 INR).",
        "Schedule must use strict 24h HH:MM slots with zero overlaps from load-in through pack-out.",
        "Include quality Indian catering and beverage service (chai/coffee, starters, buffet dinner) for 60 evening guests.",
        "Schedule dedicated AV soundcheck and offline backup demo rehearsal prior to guest arrival.",
        "Maintain at least a 3% Contingency Reserve (₹1,800–₹2,000) for overtime or last-minute AV needs.",
    ],
    subtasks=[
        "Book coworking/incubator event hall and terrace lounge with demo stage and cocktail tables.",
        "Arrange veg starters (paneer tikka, mini samosas), buffet dinner, and artisanal chai/coffee & mocktail bar.",
        "Sequence load-in, AV rehearsal, investor check-in, startup pitches, Q&A, demo kiosks, and pack-out.",
        "Assign owners for QR/tablet check-in, live demo failover, photography/reel capture, and venue closeout.",
    ],
    budget_guidance=[
        "Keep coworking/incubator evening venue buyout near 27% (₹16,000) and hospitality near 37.5% (₹22,500).",
        "Allocate ₹7,500 to LED screen/projector, collar mics, and stage lighting plus ₹5,500 for photo/reel coverage.",
        "Keep branding lean with a stage flex backdrop and 4 standees (₹3,000) and reserve ₹2,000 for contingency.",
    ],
)

_MIXER_FINAL_PLAN = EventPlan(
    schedule=[
        ScheduleItem(
            start_time="16:30",
            end_time="17:30",
            title="Venue Load-In, Staging & Demo Kiosk Setup",
            notes="Arrange high-top networking tables, stage flex backdrop, 4 standees, and 3 startup demo kiosks.",
        ),
        ScheduleItem(
            start_time="17:30",
            end_time="18:15",
            title="AV Soundcheck & Live Demo Rehearsal",
            notes="Test wireless collar mics, LED screen/projector, 5G backup hotspot, and offline backup demo videos.",
        ),
        ScheduleItem(
            start_time="18:15",
            end_time="19:00",
            title="Founder & Investor Check-In + Welcome Chai/Coffee",
            notes="Tablet badge check-in with artisanal masala chai, filter coffee, and welcome mocktails.",
        ),
        ScheduleItem(
            start_time="19:00",
            end_time="20:00",
            title="Welcome Address & Startup Demo Pitches",
            notes="Opening remarks followed by 5 curated 8-minute live startup product demos.",
        ),
        ScheduleItem(
            start_time="20:00",
            end_time="20:30",
            title="Investor Fireside Q&A Panel",
            notes="Moderated angel and seed investor discussion with two handheld audience Q&A mics.",
        ),
        ScheduleItem(
            start_time="20:30",
            end_time="22:00",
            title="Interactive Demo Kiosks, Buffet Dinner & Mixer",
            notes="Hands-on founder booths alongside paneer tikka, mini samosas, veg buffet dinner, and mocktail bar.",
        ),
        ScheduleItem(
            start_time="22:00",
            end_time="22:45",
            title="Closing, Pack-Out & Venue Walkthrough",
            notes="Pack demo hardware, settle catering count, and complete incubator venue manager sign-off.",
        ),
    ],
    budget_items=[
        BudgetItem(category="Venue", item="Coworking & Incubator Event Hall + Terrace Lounge (Evening Buyout)", cost=16000.0),
        BudgetItem(category="Catering", item="Paneer Tikka, Mini Samosas, Veg Starters & Buffet Dinner (60 Pax)", cost=18000.0),
        BudgetItem(category="Beverage", item="Artisanal Chai & Filter Coffee Bar, Mocktails & Packaged Water", cost=4500.0),
        BudgetItem(category="AV & Production", item="LED Screen/Projector, Collar Mics, Stage Lighting & Demo Backup", cost=7500.0),
        BudgetItem(category="Media", item="Event Photographer & Highlight Reel Videographer", cost=5500.0),
        BudgetItem(category="Branding & Print", item="Stage Flex Backdrop, 4 Roll-up Standees, Passes & Lanyards", cost=3000.0),
        BudgetItem(category="Staffing", item="Check-in Coordinators, Emcee & Housekeeping Support", cost=2000.0),
        BudgetItem(category="Contingency", item="Overtime & On-Site Emergency Reserve", cost=2000.0),
    ],
    total_budget=58500.0,
    checklist=[
        ChecklistItem(task="Finalize incubator hall buyout and evening terrace access permit", owner="Event Producer", done=False),
        ChecklistItem(task="Confirm veg starters, dinner menu, and chai/mocktail bar for 60 guests", owner="Hospitality Lead", done=False),
        ChecklistItem(task="Verify live demo Wi-Fi, 5G hotspot failover, and offline backup pitch videos", owner="Tech & Demo Lead", done=False),
        ChecklistItem(task="Print stage flex backdrop, 4 standees, and 60 founder/investor passes", owner="Brand Coordinator", done=False),
        ChecklistItem(task="Brief photographer and videographer on pitch stage and networking shot list", owner="Media Lead", done=False),
        ChecklistItem(task="Sync RSVP list of founders and investors into check-in tablet", owner="Guest Relations Lead", done=False),
        ChecklistItem(task="Execute 22:00 pack-out checklist and close out venue invoice", owner="Event Producer", done=False),
    ],
)

CACHED_PRESETS: dict[str, dict[str, Any]] = {
    "college_tech_workshop": {
        "name": "College Tech Workshop",
        "request": COLLEGE_TECH_WORKSHOP_REQUEST,
        "brief": _WORKSHOP_BRIEF,
        "draft_plan": _WORKSHOP_DRAFT_PLAN,
        "draft_ai_issues": _WORKSHOP_DRAFT_AI_ISSUES,
        "final_plan": _WORKSHOP_FINAL_PLAN,
    },
    "startup_demo_day_mixer": {
        "name": "Startup Demo Day Mixer",
        "request": STARTUP_MIXER_REQUEST,
        "brief": _MIXER_BRIEF,
        "draft_plan": None,
        "draft_ai_issues": [],
        "final_plan": _MIXER_FINAL_PLAN,
    },
}


def _select_preset_key(req: EventRequest) -> str:
    """Select the closest cached preset based on event keywords, then budget/guest proximity."""
    text = req.event_type.lower()
    workshop_keywords = ("workshop", "college", "campus", "tech", "student", "hackathon", "seminar", "training")
    mixer_keywords = ("launch", "startup", "mixer", "product", "networking", "party", "showcase", "demo")

    workshop_hits = sum(1 for kw in workshop_keywords if kw in text)
    mixer_hits = sum(1 for kw in mixer_keywords if kw in text)
    if workshop_hits > mixer_hits:
        return "college_tech_workshop"
    if mixer_hits > workshop_hits:
        return "startup_demo_day_mixer"

    best_key = "college_tech_workshop"
    best_distance = float("inf")
    for key, entry in CACHED_PRESETS.items():
        preset_req: EventRequest = entry["request"]
        budget_diff = abs(req.budget - preset_req.budget) / max(preset_req.budget, 1.0)
        guest_diff = abs(req.guests - preset_req.guests) / max(preset_req.guests, 1)
        dist = budget_diff + guest_diff
        if dist < best_distance:
            best_distance = dist
            best_key = key
    return best_key


def _scale_plan_budget(plan: EventPlan, target_budget: float, preset_budget: float) -> EventPlan:
    """Proportionally scale a plan's budget_items if the caller's budget differs from the preset."""
    if target_budget <= 0 or abs(target_budget - preset_budget) <= 0.01:
        return plan

    scale = target_budget / preset_budget
    scaled_items = [
        BudgetItem(
            category=item.category,
            item=item.item,
            cost=round(max(item.cost * scale, 1.0), 2),
        )
        for item in plan.budget_items
    ]
    total = round(sum(item.cost for item in scaled_items), 2)
    if total > target_budget and scaled_items:
        # Trim overage from the largest line item so total_budget stays <= target_budget.
        largest_idx = max(range(len(scaled_items)), key=lambda idx: scaled_items[idx].cost)
        excess = round(total - target_budget, 2)
        adjusted_cost = round(max(scaled_items[largest_idx].cost - excess, 0.0), 2)
        scaled_items[largest_idx] = BudgetItem(
            category=scaled_items[largest_idx].category,
            item=scaled_items[largest_idx].item,
            cost=adjusted_cost,
        )
        total = round(sum(item.cost for item in scaled_items), 2)

    return EventPlan(
        schedule=plan.schedule,
        budget_items=scaled_items,
        total_budget=total,
        checklist=plan.checklist,
    )


def _adapt_brief_for_request(brief: MastermindBrief, req: EventRequest, preset_req: EventRequest) -> MastermindBrief:
    """Adjust currency labels in the cached MastermindBrief when caller uses a different currency or budget."""
    if req.currency == preset_req.currency and abs(req.budget - preset_req.budget) <= 0.01:
        return brief
    formatted_cap = format_currency(req.budget, req.currency)
    per_guest = format_currency(req.budget / max(req.guests, 1), req.currency)
    return MastermindBrief(
        summary=(
            f"Plan {req.event_type} for {req.guests} guests on {req.date} within a budget cap of "
            f"{formatted_cap} ({per_guest}/guest in {req.currency}), ensuring realistic pricing, "
            "complete logistics, and zero schedule overlaps."
        ),
        constraints=[
            f"Total budget_items sum must equal total_budget and must not exceed {formatted_cap} ({req.budget:.2f} {req.currency}).",
            *brief.constraints[1:],
        ],
        subtasks=brief.subtasks,
        budget_guidance=brief.budget_guidance,
    )


def _scale_draft_if_needed(
    draft_plan: EventPlan,
    req: EventRequest,
    preset_req: EventRequest,
) -> EventPlan:
    """Keep Preset 1 draft exceeding budget in INR <= 26.6k, or scale cleanly for USD/larger budgets."""
    if req.currency == preset_req.currency and req.budget <= draft_plan.total_budget - 0.01:
        return draft_plan
    target_over_budget = round(max(req.budget * 1.07, 100.0), 2)
    return _scale_plan_budget(draft_plan, target_over_budget, draft_plan.total_budget)


def get_fallback_stream(
    req: EventRequest,
    reason: str | None = None,
) -> Generator[dict[str, Any], None, None]:
    """Yield a complete simulated SSE event sequence from the closest cached preset."""
    preset_key = _select_preset_key(req)
    preset = CACHED_PRESETS[preset_key]
    preset_req: EventRequest = preset["request"]
    preset_name: str = preset["name"]
    brief: MastermindBrief = _adapt_brief_for_request(preset["brief"], req, preset_req)
    raw_draft_plan: EventPlan | None = preset["draft_plan"]
    draft_ai_issues: list[str] = list(preset["draft_ai_issues"])
    final_plan: EventPlan = _scale_plan_budget(preset["final_plan"], req.budget, preset_req.budget)

    formatted_budget = format_currency(req.budget, req.currency)
    mode_note = f"Fallback Demo Mode ({preset_name} preset)"
    if reason:
        short_reason = reason.strip().splitlines()[0][:120]
        mode_note = f"{mode_note}: {short_reason}"

    yield {
        "event": "agent_start",
        "agent": "Mastermind",
        "iteration": 0,
        "fallback": True,
        "message": (
            f"[{mode_note}] Analyzing constraints for {req.event_type} "
            f"({req.guests} guests, budget {formatted_budget})."
        ),
    }
    yield {
        "event": "agent_output",
        "agent": "Mastermind",
        "iteration": 0,
        "fallback": True,
        "data": brief.model_dump(),
    }

    initial_plan: EventPlan
    score_progression: list[int] = []

    if raw_draft_plan is not None:
        draft_plan = _scale_draft_if_needed(raw_draft_plan, req, preset_req)
        initial_plan = draft_plan
        draft_dict = draft_plan.model_dump()
        draft_det_issues = validate_plan(draft_plan, req)
        if not draft_det_issues and raw_draft_plan is _WORKSHOP_DRAFT_PLAN:
            draft_det_issues = validate_plan(draft_plan, preset_req)

        draft_workhorse_score = compute_readiness_score(draft_plan, req, draft_det_issues)

        yield {
            "event": "agent_start",
            "agent": "Workhorse",
            "iteration": 0,
            "fallback": True,
            "message": f"[Fallback Demo] Generating initial plan for {req.event_type}.",
        }
        yield {
            "event": "agent_output",
            "agent": "Workhorse",
            "iteration": 0,
            "fallback": True,
            "data": draft_dict,
            "plan": draft_dict,
            "readiness_score": draft_workhorse_score,
        }

        draft_merged = draft_det_issues + draft_ai_issues
        draft_critique = Critique(approved=(len(draft_merged) == 0), issues=draft_merged)
        draft_critique_score = compute_readiness_score(draft_plan, req, draft_critique.issues)
        score_progression.append(draft_critique_score)

        yield {
            "event": "agent_start",
            "agent": "Devil's Advocate",
            "iteration": 0,
            "fallback": True,
            "message": "[Fallback Demo] Auditing plan (iteration 0) with deterministic checks and AI critique.",
        }
        yield {
            "event": "critique",
            "agent": "Devil's Advocate",
            "iteration": 0,
            "fallback": True,
            "data": draft_critique.model_dump(),
            "deterministic_issues": draft_det_issues,
            "ai_issues": draft_ai_issues,
            "readiness_score": draft_critique_score,
            "plan": draft_dict,
        }

        yield {
            "event": "revision_triggered",
            "iteration": 0,
            "next_iteration": 1,
            "fallback": True,
            "issues": draft_critique.issues,
            "message": f"Found {len(draft_critique.issues)} issue(s); sending back to Workhorse for revision 1.",
        }

        final_iter = 1
        yield {
            "event": "agent_start",
            "agent": "Workhorse",
            "iteration": 1,
            "fallback": True,
            "message": f"[Fallback Demo] Revising plan (revision 1/2) for {req.event_type}.",
        }
    else:
        final_iter = 0
        initial_plan = final_plan
        yield {
            "event": "agent_start",
            "agent": "Workhorse",
            "iteration": 0,
            "fallback": True,
            "message": f"[Fallback Demo] Generating initial plan for {req.event_type}.",
        }

    final_dict = final_plan.model_dump()
    final_det_issues = validate_plan(final_plan, req)
    final_workhorse_score = compute_readiness_score(final_plan, req, final_det_issues)
    yield {
        "event": "agent_output",
        "agent": "Workhorse",
        "iteration": final_iter,
        "fallback": True,
        "data": final_dict,
        "plan": final_dict,
        "readiness_score": final_workhorse_score,
    }

    final_ai_issues: list[str] = []
    final_critique = Critique(approved=(len(final_det_issues) == 0), issues=final_det_issues)
    final_critique_score = compute_readiness_score(final_plan, req, final_critique.issues)
    score_progression.append(final_critique_score)

    yield {
        "event": "agent_start",
        "agent": "Devil's Advocate",
        "iteration": final_iter,
        "fallback": True,
        "message": f"[Fallback Demo] Auditing plan (iteration {final_iter}) with deterministic checks and AI critique.",
    }
    yield {
        "event": "critique",
        "agent": "Devil's Advocate",
        "iteration": final_iter,
        "fallback": True,
        "data": final_critique.model_dump(),
        "deterministic_issues": final_det_issues,
        "ai_issues": final_ai_issues,
        "readiness_score": final_critique_score,
        "plan": final_dict,
    }

    yield {
        "event": "final_plan",
        "approved": final_critique.approved,
        "iterations": final_iter + 1,
        "revisions_used": final_iter,
        "fallback": True,
        "message": f"Completed via {mode_note}.",
        "plan": final_dict,
        "initial_plan": initial_plan.model_dump(),
        "critique": final_critique.model_dump(),
        "score_progression": score_progression,
        "readiness_score": score_progression[-1],
    }
