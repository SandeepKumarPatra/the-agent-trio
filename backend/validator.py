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
)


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


def check_schedule_overlaps(plan: EventPlan) -> list[str]:
    """Validate 24h HH:MM timestamps, slot order, and overlapping schedule items."""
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

    valid_slots.sort(key=lambda entry: (entry[0], entry[1]))
    for i in range(len(valid_slots)):
        s_start, s_end, s_start_str, s_end_str, s_title = valid_slots[i]
        for j in range(i + 1, len(valid_slots)):
            n_start, n_end, n_start_str, n_end_str, n_title = valid_slots[j]
            if n_start >= s_end:
                break
            issues.append(
                f"[Schedule Check] Overlapping slots: '{s_title}' ({s_start_str}-{s_end_str}) "
                f"overlaps with '{n_title}' ({n_start_str}-{n_end_str})."
            )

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
