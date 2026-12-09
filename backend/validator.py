from __future__ import annotations

import re

from backend.schemas import EventPlan, EventRequest

_TIME_RE = re.compile(r"^([01]\d|2[0-3]):([0-5]\d)$")

_FOOD_KEYWORDS = (
    "food",
    "refreshment",
    "refreshments",
    "catering",
    "meal",
    "meals",
    "lunch",
    "dinner",
    "breakfast",
    "snack",
    "snacks",
    "beverage",
    "beverages",
    "drink",
    "drinks",
    "coffee",
    "tea",
    "buffet",
    "banquet",
    "chai",
    "samosa",
    "thali",
    "tiffin",
    "biryani",
    "pav bhaji",
    "poha",
    "idli",
    "dosa",
    "nashta",
    "high tea",
    "pakora",
    "kachori",
    "vada",
    "lunchbox",
)

_CONTINGENCY_KEYWORDS = (
    "contingency",
    "buffer",
    "reserve",
    "emergency",
)

_SETUP_KEYWORDS = (
    "setup",
    "set-up",
    "set up",
    "load-in",
    "load in",
    "stress test",
    "soundcheck",
    "rehearsal",
    "staging",
)

_REGISTRATION_KEYWORDS = (
    "registration",
    "check-in",
    "checkin",
    "check in",
    "doors open",
    "badge",
)

_BREAK_KEYWORDS = (
    "break",
    "lunch",
    "dinner",
    "breakfast",
    "coffee",
    "tea",
    "chai",
    "samosa",
    "refreshment",
    "snack",
    "snacks",
    "high tea",
    "tiffin",
    "thali",
    "networking",
    "mixer",
)

_TEARDOWN_KEYWORDS = (
    "teardown",
    "tear-down",
    "tear down",
    "pack-out",
    "pack out",
    "strike",
    "cleanup",
    "clean-up",
    "clean up",
    "closeout",
    "walkthrough",
    "equipment return",
)


def _format_indian_integer(value: int) -> str:
    """Format a non-negative integer with Indian 3-2-2 digit grouping."""
    digits = str(value)
    if len(digits) <= 3:
        return digits
    last_three = digits[-3:]
    rest = digits[:-3]
    groups: list[str] = []
    while len(rest) > 2:
        groups.append(rest[-2:])
        rest = rest[:-2]
    if rest:
        groups.append(rest)
    return ",".join(reversed(groups)) + "," + last_three


def format_currency(amount: float, currency: str = "INR") -> str:
    """Format a monetary amount cleanly for INR (₹) or USD ($)."""
    sign = "-" if amount < 0 else ""
    abs_val = round(abs(amount), 2)
    curr = (currency or "INR").strip().upper()

    if curr == "USD":
        if abs_val.is_integer():
            return f"{sign}${int(abs_val):,}"
        return f"{sign}${abs_val:,.2f}"

    whole = int(abs_val)
    frac = round(abs_val - whole, 2)
    formatted_whole = _format_indian_integer(whole)
    if frac == 0:
        return f"{sign}₹{formatted_whole}"
    frac_str = f"{frac:.2f}"[1:]  # '.xx'
    return f"{sign}₹{formatted_whole}{frac_str}"


def _parse_hhmm(value: str) -> int | None:
    """Parse a strict 24-hour HH:MM string into minutes since midnight."""
    match = _TIME_RE.match(value.strip())
    if not match:
        return None
    hours, minutes = int(match.group(1)), int(match.group(2))
    return hours * 60 + minutes


def check_budget_math(plan: EventPlan, req: EventRequest) -> list[str]:
    """Verify itemized costs sum to total_budget and stay within req.budget."""
    issues: list[str] = []

    for item in plan.budget_items:
        if item.cost < 0:
            issues.append(
                f"[Math Check] Budget item '{item.item}' ({item.category}) has a negative cost ({item.cost})."
            )

    if plan.total_budget < 0:
        issues.append(f"[Math Check] total_budget cannot be negative ({plan.total_budget}).")

    items_sum = round(sum(item.cost for item in plan.budget_items), 2)
    declared_total = round(plan.total_budget, 2)
    max_budget = round(req.budget, 2)

    if abs(items_sum - declared_total) > 0.01:
        issues.append(
            f"[Math Check] Sum of budget_items ({items_sum:.2f}) does not equal total_budget ({declared_total:.2f})."
        )

    if items_sum > max_budget + 0.01:
        overage = round(items_sum - max_budget, 2)
        issues.append(
            f"[Math Check] Sum of budget_items ({items_sum:.2f}) exceeds requested budget ({max_budget:.2f}) by {overage:.2f}."
        )

    return issues


def _analyze_schedule(plan: EventPlan) -> tuple[list[str], int, int, int]:
    """Return (issues, total_slots, valid_time_slots, overlap_count)."""
    issues: list[str] = []
    valid_slots: list[tuple[int, int, str, str, str]] = []

    for idx, slot in enumerate(plan.schedule, start=1):
        start_mins = _parse_hhmm(slot.start_time)
        end_mins = _parse_hhmm(slot.end_time)

        if start_mins is None:
            issues.append(
                f"[Schedule Check] Slot #{idx} ('{slot.title}') has invalid 24h HH:MM start_time '{slot.start_time}'."
            )
        if end_mins is None:
            issues.append(
                f"[Schedule Check] Slot #{idx} ('{slot.title}') has invalid 24h HH:MM end_time '{slot.end_time}'."
            )
        if start_mins is None or end_mins is None:
            continue

        if end_mins <= start_mins:
            issues.append(
                f"[Schedule Check] Slot #{idx} ('{slot.title}') has end_time ({slot.end_time}) <= start_time ({slot.start_time})."
            )
            continue

        valid_slots.append((start_mins, end_mins, slot.start_time.strip(), slot.end_time.strip(), slot.title))

    overlap_count = 0
    valid_slots.sort(key=lambda entry: (entry[0], entry[1]))
    for i in range(len(valid_slots)):
        s_start, s_end, s_start_str, s_end_str, s_title = valid_slots[i]
        for j in range(i + 1, len(valid_slots)):
            n_start, n_end, n_start_str, n_end_str, n_title = valid_slots[j]
            if n_start >= s_end:
                break
            overlap_count += 1
            issues.append(
                f"[Schedule Check] Overlapping slots: '{s_title}' ({s_start_str}-{s_end_str}) "
                f"overlaps with '{n_title}' ({n_start_str}-{n_end_str})."
            )

    return issues, len(plan.schedule), len(valid_slots), overlap_count


def check_schedule_overlaps(plan: EventPlan) -> list[str]:
    """Validate 24h HH:MM timestamps, slot order, and overlapping schedule items."""
    issues, _, _, _ = _analyze_schedule(plan)
    return issues


def check_logistics_sanity(plan: EventPlan, req: EventRequest) -> list[str]:
    """Check essential logistics requirements such as catering for >= 20 guests."""
    issues: list[str] = []
    if req.guests >= 20:
        has_food = any(
            item.cost > 0
            and any(kw in f"{item.category} {item.item}".lower() for kw in _FOOD_KEYWORDS)
            for item in plan.budget_items
        )
        if not has_food:
            issues.append(
                f"[Logistics Check] Event has {req.guests} guests (>= 20) but includes no non-zero "
                "food, refreshment, or catering budget item."
            )
    return issues


def validate_plan(plan: EventPlan, req: EventRequest) -> list[str]:
    """Run all deterministic Python validation checks on an EventPlan."""
    return [
        *check_budget_math(plan, req),
        *check_schedule_overlaps(plan),
        *check_logistics_sanity(plan, req),
    ]


def compute_readiness_score(plan: EventPlan, req: EventRequest, issues: list[str]) -> int:
    """Deterministically score an EventPlan from 0..100 without any LLM calls."""
    score = 0.0

    # 1. Budget accuracy (30 pts)
    items_sum = round(sum(item.cost for item in plan.budget_items), 2)
    declared_total = round(plan.total_budget, 2)
    max_budget = round(req.budget, 2)
    has_negative = any(item.cost < 0 for item in plan.budget_items) or plan.total_budget < 0

    if plan.budget_items and not has_negative:
        score += 5.0

    if not has_negative and plan.budget_items:
        math_diff = abs(items_sum - declared_total)
        if math_diff <= 0.01:
            score += 15.0
        elif declared_total > 0 and math_diff / declared_total <= 0.05:
            score += 6.0

        if max_budget > 0:
            if items_sum <= max_budget + 0.01 and declared_total <= max_budget + 0.01:
                score += 10.0
            else:
                overage_ratio = max(items_sum - max_budget, declared_total - max_budget) / max_budget
                if overage_ratio <= 0.10:
                    score += 4.0

    # 2. Contingency reserve (10 pts)
    contingency_cost = sum(
        item.cost
        for item in plan.budget_items
        if item.cost > 0
        and any(kw in f"{item.category} {item.item}".lower() for kw in _CONTINGENCY_KEYWORDS)
    )
    reference_budget = max_budget if max_budget > 0 else max(items_sum, 1.0)
    if contingency_cost > 0:
        score += 5.0
        target_contingency = 0.03 * reference_budget
        if contingency_cost >= target_contingency - 0.01:
            score += 5.0
        elif target_contingency > 0:
            score += 5.0 * min(1.0, contingency_cost / target_contingency)

    # 3. Schedule validity & operational completeness (35 pts)
    _, total_slots, valid_slots, overlap_count = _analyze_schedule(plan)
    if total_slots > 0:
        score += 5.0
        score += 10.0 * (valid_slots / total_slots)
        if overlap_count == 0 and valid_slots > 0:
            score += 10.0
        elif overlap_count > 0:
            score += max(0.0, 10.0 - 5.0 * overlap_count)

        schedule_text = " ".join(f"{s.title} {s.notes}".lower() for s in plan.schedule)
        phase_groups = (
            _SETUP_KEYWORDS,
            _REGISTRATION_KEYWORDS,
            _BREAK_KEYWORDS,
            _TEARDOWN_KEYWORDS,
        )
        covered_phases = sum(1 for group in phase_groups if any(kw in schedule_text for kw in group))
        score += 2.5 * covered_phases

    # 4. Checklist & logistics readiness (25 pts)
    valid_checklist = [
        item for item in plan.checklist if item.task.strip() and item.owner.strip()
    ]
    if len(valid_checklist) >= 3:
        score += 15.0
    elif len(valid_checklist) >= 1:
        score += 8.0

    if not check_logistics_sanity(plan, req):
        score += 10.0

    # 5. Deduct points for remaining deterministic & AI Critique issues
    det_count = 0
    ai_count = 0
    for issue in issues:
        if issue.strip().startswith("[AI Critique]"):
            ai_count += 1
        elif issue.strip():
            det_count += 1

    score -= 3.0 * det_count
    score -= 3.0 * ai_count

    return max(0, min(100, int(round(score))))
