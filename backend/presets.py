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
from backend.validator import validate_plan

# ---------------------------------------------------------------------------
# Preset A: College Tech Workshop (showcases full 2-iteration revision loop)
# ---------------------------------------------------------------------------

COLLEGE_TECH_WORKSHOP_REQUEST = EventRequest(
    event_type="College Tech Workshop",
    date="2026-12-20",
    budget=15000.0,
    guests=100,
)

_WORKSHOP_BRIEF = MastermindBrief(
    summary=(
        "Organize a full-day, hands-on College Tech Workshop for 100 attendees on 2026-12-20 "
        "within a tight $15,000.00 cap ($150.00/guest), prioritizing reliable Wi-Fi/power, "
        "student-friendly catering, and zero-overlap pacing."
    ),
    constraints=[
        "Total budget_items sum must equal total_budget and must not exceed 15000.00.",
        "All schedule slots must use strict 24h HH:MM format with zero overlaps, including setup, check-in, breaks, and teardown.",
        "Include dedicated non-zero catering/refreshments for 100 attendees (morning coffee, lunch, afternoon snacks).",
        "Provision high-density Wi-Fi, surge-protected power strips, and AV checks before doors open.",
    ],
    subtasks=[
        "Book university engineering auditorium and atrium with AV and high-bandwidth Wi-Fi.",
        "Arrange bulk campus catering (coffee/pastries, boxed lunches, afternoon snacks) within budget.",
        "Schedule keynote, two hands-on coding labs, lunch networking, team demos, and teardown.",
        "Assign owners for dual-lane check-in, AV/Wi-Fi stress testing, TA staffing, and cleanup.",
    ],
    budget_guidance=[
        "Leverage campus auditorium rates to keep venue and AV under 36% of total budget.",
        "Use bulk boxed lunches and self-serve beverage stations to keep catering near $41/guest.",
        "Replace expensive apparel swag with lanyards/stickers and preserve a modest contingency reserve.",
    ],
)

_WORKSHOP_DRAFT_PLAN = EventPlan(
    schedule=[
        ScheduleItem(
            start_time="08:00",
            end_time="08:45",
            title="Venue & AV Setup",
            notes="Set up projector and wireless microphones in main auditorium.",
        ),
        ScheduleItem(
            start_time="08:45",
            end_time="09:00",
            title="Attendee Registration",
            notes="Single check-in desk for 100 attendees before keynote.",
        ),
        ScheduleItem(
            start_time="09:00",
            end_time="09:45",
            title="Opening Keynote: Applied AI Systems",
            notes="Welcome remarks and workshop overview.",
        ),
        ScheduleItem(
            start_time="09:45",
            end_time="12:00",
            title="Hands-On Lab 1: Multi-Agent Workflows",
            notes="Attendees build starter workflows on personal laptops.",
        ),
        ScheduleItem(
            start_time="12:00",
            end_time="13:00",
            title="Midday Break & Networking",
            notes="Open networking hour in the engineering atrium.",
        ),
        ScheduleItem(
            start_time="13:00",
            end_time="15:30",
            title="Hands-On Lab 2: Full-Stack Deployment",
            notes="Guided deployment lab with mentor office hours.",
        ),
        ScheduleItem(
            start_time="15:30",
            end_time="16:30",
            title="Team Demo Showcase & Q&A",
            notes="Student teams share live demos and take audience questions.",
        ),
        ScheduleItem(
            start_time="16:30",
            end_time="17:15",
            title="Closing Remarks & Teardown",
            notes="Wrap-up survey and pack AV gear.",
        ),
    ],
    budget_items=[
        BudgetItem(category="Venue", item="University Engineering Auditorium Rental", cost=3800.0),
        BudgetItem(category="AV", item="Projector, Wireless Mics & Livestream Rig", cost=2600.0),
        BudgetItem(category="Speakers", item="Guest Instructor Honoraria & Travel", cost=4200.0),
        BudgetItem(category="Swag", item="Custom Hoodies & Branded Notebooks (100x)", cost=3400.0),
        BudgetItem(category="Marketing", item="Campus Posters, Flyers & Digital Ads", cost=1100.0),
        BudgetItem(category="Operations", item="Badges, Signage & Registration Supplies", cost=750.0),
    ],
    total_budget=15850.0,
    checklist=[
        ChecklistItem(task="Confirm auditorium booking and AV contract", owner="Logistics Lead", done=False),
        ChecklistItem(task="Coordinate speaker slide decks and lab repos", owner="Program Lead", done=False),
        ChecklistItem(task="Order workshop swag and attendee badges", owner="Marketing Coordinator", done=False),
        ChecklistItem(task="Print directional signage for check-in desk", owner="Volunteer Lead", done=False),
    ],
)

_WORKSHOP_DRAFT_AI_ISSUES = [
    "[AI Critique] Only 15 minutes (08:45-09:00) is allocated for registering 100 attendees with laptops; expand check-in to 30 minutes with dual lanes to prevent bottlenecks.",
    "[AI Critique] Hands-on coding labs for 100 laptops lack dedicated power-strip distribution, Wi-Fi load testing, and an afternoon refreshment break.",
    "[AI Critique] Custom hoodies ($3,400.00) crowd out essential catering and contingency funds; replace with low-cost lanyards and stickers.",
]

_WORKSHOP_FINAL_PLAN = EventPlan(
    schedule=[
        ScheduleItem(
            start_time="07:45",
            end_time="08:30",
            title="Venue, Power & Wi-Fi Stress Test",
            notes="Deploy 25 surge-protected power strips, test 100-device Wi-Fi capacity, and verify projector and wireless mics.",
        ),
        ScheduleItem(
            start_time="08:30",
            end_time="09:00",
            title="Attendee Check-In & Morning Coffee",
            notes="Two-lane QR badge check-in for 100 attendees with self-serve coffee, tea, and pastries.",
        ),
        ScheduleItem(
            start_time="09:00",
            end_time="09:45",
            title="Opening Keynote: Applied AI Architecture",
            notes="Welcome remarks, workshop objectives, and live multi-agent architecture walkthrough.",
        ),
        ScheduleItem(
            start_time="09:45",
            end_time="11:45",
            title="Hands-On Lab 1: Multi-Agent Workflows",
            notes="Guided coding session with 6 roaming student TAs assisting attendees on starter repos.",
        ),
        ScheduleItem(
            start_time="11:45",
            end_time="12:45",
            title="Catered Lunch & Peer Networking",
            notes="Buffet boxed lunches (including vegetarian, vegan, and gluten-free options) in the engineering atrium.",
        ),
        ScheduleItem(
            start_time="12:45",
            end_time="14:30",
            title="Hands-On Lab 2: Tooling, Testing & Evaluation",
            notes="Pair programming lab focused on deterministic validators and API streaming.",
        ),
        ScheduleItem(
            start_time="14:30",
            end_time="14:50",
            title="Afternoon Refreshment Break",
            notes="Cold beverages, fruit, and energy snacks to keep momentum high before team demos.",
        ),
        ScheduleItem(
            start_time="14:50",
            end_time="16:00",
            title="Team Lightning Demos & Mentor Feedback",
            notes="Selected student teams present 4-minute prototypes with live panel Q&A.",
        ),
        ScheduleItem(
            start_time="16:00",
            end_time="16:30",
            title="Closing Awards & Feedback Survey",
            notes="Wrap-up remarks, QR feedback collection, and open-source resource links.",
        ),
        ScheduleItem(
            start_time="16:30",
            end_time="17:15",
            title="Venue Teardown & Equipment Return",
            notes="Collect rental power strips, clear catering waste, and complete venue sign-off.",
        ),
    ],
    budget_items=[
        BudgetItem(category="Venue", item="University Engineering Auditorium (Full Day + Atrium)", cost=3200.0),
        BudgetItem(category="AV & IT", item="Projector, Audio Tech, Wi-Fi Boost & 25 Power Strips", cost=2100.0),
        BudgetItem(category="Catering", item="Morning Coffee/Pastries, 100 Boxed Lunches & Afternoon Snacks", cost=4100.0),
        BudgetItem(category="Speakers", item="Guest Instructor Stipends & Local Transit", cost=3000.0),
        BudgetItem(category="Swag & Print", item="Lanyards, Sticker Packs, Badges & Directional Signage", cost=950.0),
        BudgetItem(category="Marketing", item="Campus Digital Screens & Department Outreach", cost=600.0),
        BudgetItem(category="Contingency", item="On-Site Emergency & Supplies Reserve", cost=900.0),
    ],
    total_budget=14850.0,
    checklist=[
        ChecklistItem(task="Finalize auditorium contract and campus IT Wi-Fi load-test ticket", owner="Logistics Lead", done=False),
        ChecklistItem(task="Confirm catering order for 100 guests including dietary accommodations", owner="Catering Coordinator", done=False),
        ChecklistItem(task="Rent 25 power strips, extension cords, and gaffer tape for lab rows", owner="AV & Tech Lead", done=False),
        ChecklistItem(task="Publish workshop GitHub repo and pre-event setup guide to registrants", owner="Program Lead", done=False),
        ChecklistItem(task="Prepare dual-lane QR check-in tablets and printed name badges", owner="Registration Lead", done=False),
        ChecklistItem(task="Recruit and brief 6 student TAs for roaming lab debugging", owner="Volunteer Coordinator", done=False),
        ChecklistItem(task="Stage directional signage from main campus entrance to auditorium", owner="Operations Lead", done=False),
        ChecklistItem(task="Execute 16:30 teardown checklist and return rental equipment", owner="Logistics Lead", done=False),
    ],
)

# ---------------------------------------------------------------------------
# Preset B: Startup Product Launch Mixer (clean first-pass approval)
# ---------------------------------------------------------------------------

STARTUP_MIXER_REQUEST = EventRequest(
    event_type="Startup Product Launch Mixer",
    date="2026-12-28",
    budget=25000.0,
    guests=60,
)

_MIXER_BRIEF = MastermindBrief(
    summary=(
        "Deliver a high-impact evening Startup Product Launch Mixer for 60 VIP guests, "
        "investors, and press on 2026-12-28 within $25,000.00 ($416.67/guest), centering on "
        "a crisp live product demo, curated hospitality, and media-ready AV."
    ),
    constraints=[
        "Total budget_items sum must equal total_budget and stay within 25000.00.",
        "Schedule must use strict 24h HH:MM slots with zero overlaps from load-in through strike.",
        "Include upscale food and hosted beverage service appropriate for 60 evening mixer guests.",
        "Schedule dedicated AV soundcheck and offline backup demo rehearsal prior to guest arrival.",
    ],
    subtasks=[
        "Secure downtown loft venue with cocktail seating, demo stage, and ambient lighting.",
        "Book chef-curated hors d'oeuvres, grazing table, and hosted craft bar for 60 guests.",
        "Sequence load-in, AV rehearsal, VIP doors open, keynote/demo, Q&A, interactive kiosks, and strike.",
        "Assign owners for tablet VIP check-in, demo failover, press photography, and venue closeout.",
    ],
    budget_guidance=[
        "Allocate roughly 29% to venue buyout, 34% to culinary/bar hospitality, and 14% to AV.",
        "Invest in photography/video capture and interactive demo kiosks to maximize launch ROI.",
        "Keep a modest contingency reserve for bar overage or last-minute AV needs.",
    ],
)

_MIXER_FINAL_PLAN = EventPlan(
    schedule=[
        ScheduleItem(
            start_time="16:00",
            end_time="17:30",
            title="Venue Load-In, Staging & Lighting Setup",
            notes="Arrange cocktail high-tops, branded step-and-repeat backdrop, 3 demo kiosks, and warm uplighting.",
        ),
        ScheduleItem(
            start_time="17:30",
            end_time="18:15",
            title="AV Soundcheck & Live Demo Rehearsal",
            notes="Test wireless lapel mics, 4K LED wall, LTE failover hotspot, and pre-recorded backup demo.",
        ),
        ScheduleItem(
            start_time="18:15",
            end_time="19:00",
            title="VIP Doors Open, Check-In & Welcome Drinks",
            notes="Tablet check-in, press badge pickup, passed appetizers, and signature welcome cocktails.",
        ),
        ScheduleItem(
            start_time="19:00",
            end_time="19:35",
            title="Founder Keynote & Live Product Launch Demo",
            notes="15-minute product vision keynote followed by a 20-minute live end-to-end walkthrough.",
        ),
        ScheduleItem(
            start_time="19:35",
            end_time="19:55",
            title="Customer Panel & Audience Q&A",
            notes="Design-partner fireside chat with two moderated handheld mics for investor and press Q&A.",
        ),
        ScheduleItem(
            start_time="19:55",
            end_time="21:30",
            title="Interactive Demo Stations & Networking Mixer",
            notes="3 hands-on product kiosks staffed by engineers alongside heavy hors d'oeuvres and craft bar.",
        ),
        ScheduleItem(
            start_time="21:30",
            end_time="22:00",
            title="Last Call, VIP Gift Bags & Departures",
            notes="Distribute launch gift kits and capture final attendee follow-up scans.",
        ),
        ScheduleItem(
            start_time="22:00",
            end_time="23:00",
            title="Strike, Gear Pack-Out & Venue Walkthrough",
            notes="Pack demo hardware, settle final bar invoice, and complete venue manager sign-off.",
        ),
    ],
    budget_items=[
        BudgetItem(category="Venue", item="Downtown Loft Event Space (Evening Buyout + Furniture)", cost=7200.0),
        BudgetItem(category="Catering", item="Passed Hors d'Oeuvres, Grazing Table & Chef Station (60 Guests)", cost=5400.0),
        BudgetItem(category="Beverage", item="3.5-Hour Hosted Craft Bar, Mocktails & Bartender Staffing", cost=3100.0),
        BudgetItem(category="AV & Production", item="4K LED Wall, Stage Audio, Uplighting & Demo Kiosk Screens", cost=3600.0),
        BudgetItem(category="Media", item="Event Photographer, Highlight Videographer & Press Kits", cost=2200.0),
        BudgetItem(category="Branding & Swag", item="Step-and-Repeat Banner, Signage & 60 VIP Gift Kits", cost=1500.0),
        BudgetItem(category="Staffing", item="Check-In Hosts, Coat Check & On-Site Event Producer", cost=800.0),
        BudgetItem(category="Contingency", item="Overtime, Valet Validation & Contingency Reserve", cost=600.0),
    ],
    total_budget=24400.0,
    checklist=[
        ChecklistItem(task="Sign loft venue buyout contract and submit certificate of insurance", owner="Event Producer", done=False),
        ChecklistItem(task="Lock final menu, allergen labels, and bar package for 60 guests", owner="Hospitality Lead", done=False),
        ChecklistItem(task="Verify live demo environment and stage offline backup video on presentation laptop", owner="CTO / Demo Lead", done=False),
        ChecklistItem(task="Deliver branded step-and-repeat, signage, and 60 VIP launch kits to venue", owner="Brand Marketing Lead", done=False),
        ChecklistItem(task="Confirm photographer and videographer shot list for keynote and crowd moments", owner="PR & Media Lead", done=False),
        ChecklistItem(task="Sync VIP, investor, and press guest list into tablet check-in app", owner="Guest Relations Lead", done=False),
        ChecklistItem(task="Conduct 22:30 final venue walkthrough and secure demo kiosk hardware", owner="Event Producer", done=False),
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
    "startup_product_launch_mixer": {
        "name": "Startup Product Launch Mixer",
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
        return "startup_product_launch_mixer"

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


def get_fallback_stream(
    req: EventRequest,
    reason: str | None = None,
) -> Generator[dict[str, Any], None, None]:
    """Yield a complete simulated SSE event sequence from the closest cached preset."""
    preset_key = _select_preset_key(req)
    preset = CACHED_PRESETS[preset_key]
    preset_req: EventRequest = preset["request"]
    preset_name: str = preset["name"]
    brief: MastermindBrief = preset["brief"]
    draft_plan: EventPlan | None = preset["draft_plan"]
    draft_ai_issues: list[str] = list(preset["draft_ai_issues"])
    final_plan: EventPlan = _scale_plan_budget(preset["final_plan"], req.budget, preset_req.budget)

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
            f"({req.guests} guests, budget {req.budget:.2f})."
        ),
    }
    yield {
        "event": "agent_output",
        "agent": "Mastermind",
        "iteration": 0,
        "fallback": True,
        "data": brief.model_dump(),
    }

    if draft_plan is not None:
        # Showcase iteration 0 draft -> Devil's Advocate critique -> revision_triggered -> iteration 1 fix.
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
            "data": draft_plan.model_dump(),
        }

        draft_det_issues = validate_plan(draft_plan, req)
        if not draft_det_issues and draft_plan is _WORKSHOP_DRAFT_PLAN:
            # Ensure deterministic validation runs against the preset request if custom budget > draft sum.
            draft_det_issues = validate_plan(draft_plan, preset_req)

        draft_merged = draft_det_issues + draft_ai_issues
        draft_critique = Critique(approved=(len(draft_merged) == 0), issues=draft_merged)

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
        "iteration": final_iter,
        "fallback": True,
        "data": final_plan.model_dump(),
    }

    final_det_issues = validate_plan(final_plan, req)
    final_ai_issues: list[str] = []
    final_critique = Critique(approved=(len(final_det_issues) == 0), issues=final_det_issues)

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
    }

    yield {
        "event": "final_plan",
        "approved": final_critique.approved,
        "iterations": final_iter + 1,
        "revisions_used": final_iter,
        "fallback": True,
        "message": f"Completed via {mode_note}.",
        "plan": final_plan.model_dump(),
        "critique": final_critique.model_dump(),
    }
