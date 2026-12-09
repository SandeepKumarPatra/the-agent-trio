from __future__ import annotations

import json
import sys
from pathlib import Path
from unittest.mock import patch

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from backend.schemas import (
    BudgetItem,
    ChecklistItem,
    Critique,
    EventPlan,
    EventRequest,
    ScheduleItem,
)
from backend.validator import (
    check_budget_math,
    check_logistics_sanity,
    check_schedule_overlaps,
    compute_readiness_score,
    validate_plan,
)


def _make_valid_plan(
    *,
    budget_items: list[BudgetItem] | None = None,
    total_budget: float | None = None,
    schedule: list[ScheduleItem] | None = None,
) -> EventPlan:
    items = budget_items or [
        BudgetItem(category="Venue", item="Main Auditorium", cost=5000.0),
        BudgetItem(category="Catering", item="Lunch and Coffee", cost=4000.0),
        BudgetItem(category="AV", item="Sound & Projector", cost=1000.0),
    ]
    total = round(sum(i.cost for i in items), 2) if total_budget is None else total_budget
    slots = schedule or [
        ScheduleItem(start_time="08:30", end_time="09:00", title="Registration", notes="Check-in desk"),
        ScheduleItem(start_time="09:00", end_time="12:00", title="Workshop", notes="Main session"),
        ScheduleItem(start_time="12:00", end_time="13:00", title="Lunch", notes="Buffet catering"),
    ]
    return EventPlan(
        schedule=slots,
        budget_items=items,
        total_budget=total,
        checklist=[
            ChecklistItem(task="Confirm venue contract", owner="Event Lead", done=False),
            ChecklistItem(task="Test projector and mics", owner="AV Lead", done=False),
        ],
    )


def _parse_sse(raw_text: str) -> list[tuple[str, dict]]:
    events: list[tuple[str, dict]] = []
    current_event: str | None = None
    data_lines: list[str] = []

    for line in raw_text.splitlines():
        if line == "":
            if current_event is not None and data_lines:
                payload = json.loads("\n".join(data_lines))
                events.append((current_event, payload))
            current_event = None
            data_lines = []
        elif line.startswith("event:"):
            current_event = line[len("event:") :].strip()
        elif line.startswith("data:"):
            data_lines.append(line[len("data:") :].strip())

    if current_event is not None and data_lines:
        payload = json.loads("\n".join(data_lines))
        events.append((current_event, payload))

    return events


# --- Validator & Schema Tests ---


def test_validator_accepts_valid_plan():
    req = EventRequest(event_type="Tech Workshop", date="2026-12-20", budget=15000.0, guests=100)
    plan = _make_valid_plan()
    assert validate_plan(plan, req) == []


def test_validator_catches_budget_mismatch_and_overage():
    req = EventRequest(event_type="Tech Workshop", date="2026-12-20", budget=8000.0, guests=50)
    plan = _make_valid_plan(total_budget=9500.0)
    issues = check_budget_math(plan, req)
    assert any("[Math Check]" in issue and "does not equal" in issue for issue in issues)
    assert any("[Math Check]" in issue and "exceeds requested budget" in issue for issue in issues)


def test_validator_catches_negative_cost():
    req = EventRequest(event_type="Tech Workshop", date="2026-12-20", budget=10000.0, guests=10)
    plan = _make_valid_plan(
        budget_items=[
            BudgetItem(category="Venue", item="Room", cost=2000.0),
            BudgetItem(category="Discount", item="Credit", cost=-500.0),
        ],
        total_budget=1500.0,
    )
    issues = check_budget_math(plan, req)
    assert any("negative cost" in issue for issue in issues)


def test_validator_catches_schedule_overlaps_and_bad_times():
    plan = _make_valid_plan(
        schedule=[
            ScheduleItem(start_time="09:00", end_time="10:30", title="Session A", notes=""),
            ScheduleItem(start_time="10:00", end_time="11:00", title="Session B", notes=""),
            ScheduleItem(start_time="14:00", end_time="13:00", title="Reversed", notes=""),
            ScheduleItem(start_time="25:00", end_time="26:00", title="Invalid", notes=""),
        ]
    )
    issues = check_schedule_overlaps(plan)
    assert any("Overlapping slots" in issue for issue in issues)
    assert any("end_time (13:00) <= start_time (14:00)" in issue for issue in issues)
    assert any("invalid 24h HH:MM" in issue for issue in issues)


def test_validator_catches_missing_catering_for_20_plus_guests():
    req = EventRequest(event_type="Workshop", date="2026-12-20", budget=10000.0, guests=25)
    plan = _make_valid_plan(
        budget_items=[
            BudgetItem(category="Venue", item="Hall", cost=5000.0),
            BudgetItem(category="AV", item="Mics", cost=1000.0),
        ]
    )
    issues = check_logistics_sanity(plan, req)
    assert len(issues) == 1
    assert "[Logistics Check]" in issues[0]


def test_event_request_currency_validation():
    default_req = EventRequest(event_type="Workshop", date="2026-12-20", budget=25000.0, guests=100)
    assert default_req.currency == "INR"

    usd_req = EventRequest(
        event_type="Workshop", date="2026-12-20", budget=2500.0, guests=100, currency="usd"
    )
    assert usd_req.currency == "USD"

    with pytest.raises(ValidationError):
        EventRequest(event_type="Workshop", date="2026-12-20", budget=25000.0, guests=100, currency="EUR")


def test_validator_recognizes_indian_food_keywords():
    req = EventRequest(event_type="Workshop", date="2026-12-20", budget=25000.0, guests=50, currency="INR")
    plan = _make_valid_plan(
        budget_items=[
            BudgetItem(category="Venue", item="Auditorium", cost=5000.0),
            BudgetItem(category="Hospitality", item="Morning Chai & Samosa + Veg Thali", cost=6000.0),
        ]
    )
    assert check_logistics_sanity(plan, req) == []


def test_compute_readiness_score_deterministic_and_ordered():
    req = EventRequest(event_type="College Tech Workshop", date="2026-12-20", budget=25000.0, guests=100, currency="INR")

    clean_items = [
        BudgetItem(category="Venue", item="College Auditorium", cost=8000.0),
        BudgetItem(category="Catering", item="Chai, Samosa & Veg Lunch", cost=9500.0),
        BudgetItem(category="AV", item="Projector & Mics", cost=4500.0),
        BudgetItem(category="Contingency", item="Emergency Reserve", cost=1500.0),
    ]
    clean_schedule = [
        ScheduleItem(start_time="08:00", end_time="08:45", title="Venue Setup & Soundcheck", notes="Stage & AV check"),
        ScheduleItem(start_time="08:45", end_time="09:15", title="Attendee Registration", notes="QR check-in desk"),
        ScheduleItem(start_time="09:15", end_time="12:30", title="Workshop Session", notes="Hands-on lab"),
        ScheduleItem(start_time="12:30", end_time="13:30", title="Lunch & Chai Break", notes="Veg buffet lunch"),
        ScheduleItem(start_time="16:30", end_time="17:00", title="Venue Teardown & Cleanup", notes="Pack AV gear"),
    ]
    clean_plan = EventPlan(
        schedule=clean_schedule,
        budget_items=clean_items,
        total_budget=23500.0,
        checklist=[
            ChecklistItem(task="Book auditorium", owner="Logistics Lead", done=False),
            ChecklistItem(task="Confirm catering", owner="Catering Lead", done=False),
            ChecklistItem(task="Test projector and mics", owner="AV Lead", done=False),
        ],
    )
    clean_issues = validate_plan(clean_plan, req)
    assert clean_issues == []

    score_a = compute_readiness_score(clean_plan, req, clean_issues)
    score_b = compute_readiness_score(clean_plan, req, clean_issues)
    assert isinstance(score_a, int)
    assert score_a == score_b
    assert 90 <= score_a <= 100

    flawed_plan = _make_valid_plan(
        budget_items=[
            BudgetItem(category="Venue", item="Auditorium", cost=18000.0),
            BudgetItem(category="Swag", item="Custom T-Shirts", cost=10000.0),
        ],
        total_budget=26000.0,
        schedule=[
            ScheduleItem(start_time="09:00", end_time="11:00", title="Session A", notes="Main hall"),
            ScheduleItem(start_time="10:30", end_time="12:00", title="Session B", notes="Overlaps A"),
        ],
    )
    flawed_issues = validate_plan(flawed_plan, req) + [
        "[AI Critique] Missing refreshments and contingency reserve."
    ]
    flawed_score = compute_readiness_score(flawed_plan, req, flawed_issues)
    assert isinstance(flawed_score, int)
    assert 0 <= flawed_score < score_a
    assert flawed_score <= 75


# --- Presets Tests ---


def test_presets_fallback_stream_produces_valid_events():
    from backend.presets import get_fallback_stream

    workshop_req = EventRequest(
        event_type="College Tech Workshop",
        date="2026-12-20",
        budget=25000.0,
        guests=100,
        currency="INR",
    )
    workshop_events = list(get_fallback_stream(workshop_req))
    workshop_names = [e["event"] for e in workshop_events]
    assert "revision_triggered" in workshop_names
    assert workshop_names[-1] == "final_plan"
    first_critique = next(e for e in workshop_events if e["event"] == "critique")
    assert first_critique["data"]["approved"] is False
    assert any("[Math Check]" in i for i in first_critique["deterministic_issues"])
    assert any("[Logistics Check]" in i for i in first_critique["deterministic_issues"])
    assert any("[AI Critique]" in i for i in first_critique["ai_issues"])

    for req in [
        workshop_req,
        EventRequest(event_type="Startup Demo Day Mixer", date="2026-12-28", budget=60000.0, guests=60, currency="INR"),
        EventRequest(event_type="Startup Demo Day Mixer", date="2026-12-28", budget=2500.0, guests=60, currency="USD"),
    ]:
        events = list(get_fallback_stream(req))
        event_names = [e["event"] for e in events]
        assert "agent_start" in event_names
        assert "agent_output" in event_names
        assert "critique" in event_names
        assert event_names[-1] == "final_plan"

        workhorse_outputs = [
            e for e in events if e["event"] == "agent_output" and e["agent"] == "Workhorse"
        ]
        critiques = [e for e in events if e["event"] == "critique"]
        assert workhorse_outputs and critiques
        for ev in [*workhorse_outputs, *critiques]:
            assert isinstance(ev["readiness_score"], int)
            assert 0 <= ev["readiness_score"] <= 100
            EventPlan.model_validate(ev["plan"])

        final = events[-1]
        plan = EventPlan.model_validate(final["plan"])
        EventPlan.model_validate(final["initial_plan"])
        critique = Critique.model_validate(final["critique"])
        assert critique.approved is True
        assert validate_plan(plan, req) == []
        assert isinstance(final["readiness_score"], int)
        assert isinstance(final["score_progression"], list)
        assert len(final["score_progression"]) == len(critiques)
        assert all(isinstance(s, int) and 0 <= s <= 100 for s in final["score_progression"])
        assert final["readiness_score"] == final["score_progression"][-1]


# --- FastAPI Endpoint Tests ---


def test_api_health():
    from backend.main import app

    client = TestClient(app)
    resp = client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}


def test_api_plan_rejects_invalid_currency():
    from backend.main import app

    client = TestClient(app)
    resp = client.post(
        "/api/plan",
        json={
            "event_type": "College Tech Workshop",
            "date": "2026-12-20",
            "budget": 25000.0,
            "guests": 100,
            "currency": "EUR",
        },
    )
    assert resp.status_code == 422


def test_api_plan_sse_streaming_with_mocked_planner():
    from backend.main import app

    req = EventRequest(event_type="Mock Workshop", date="2026-12-20", budget=25000.0, guests=100, currency="INR")
    plan = _make_valid_plan()
    critique = Critique(approved=True, issues=[])
    score = compute_readiness_score(plan, req, [])

    def fake_planner(_req: EventRequest):
        yield {
            "event": "agent_start",
            "agent": "Mastermind",
            "iteration": 0,
            "message": "Analyzing",
        }
        yield {
            "event": "agent_output",
            "agent": "Mastermind",
            "iteration": 0,
            "data": {
                "summary": "Brief",
                "constraints": ["C1"],
                "subtasks": ["S1"],
                "budget_guidance": ["B1"],
            },
        }
        yield {
            "event": "agent_start",
            "agent": "Workhorse",
            "iteration": 0,
            "message": "Planning",
        }
        yield {
            "event": "agent_output",
            "agent": "Workhorse",
            "iteration": 0,
            "data": plan.model_dump(),
            "plan": plan.model_dump(),
            "readiness_score": score,
        }
        yield {
            "event": "agent_start",
            "agent": "Devil's Advocate",
            "iteration": 0,
            "message": "Auditing",
        }
        yield {
            "event": "critique",
            "agent": "Devil's Advocate",
            "iteration": 0,
            "data": critique.model_dump(),
            "deterministic_issues": [],
            "ai_issues": [],
            "readiness_score": score,
            "plan": plan.model_dump(),
        }
        yield {
            "event": "final_plan",
            "approved": True,
            "iterations": 1,
            "revisions_used": 0,
            "plan": plan.model_dump(),
            "initial_plan": plan.model_dump(),
            "critique": critique.model_dump(),
            "score_progression": [score],
            "readiness_score": score,
        }

    client = TestClient(app)
    with patch("backend.main.run_event_planner", side_effect=fake_planner):
        resp = client.post("/api/plan", json=req.model_dump())

    assert resp.status_code == 200
    assert "text/event-stream" in resp.headers.get("content-type", "")
    parsed = _parse_sse(resp.text)
    assert [name for name, _ in parsed] == [
        "agent_start",
        "agent_output",
        "agent_start",
        "agent_output",
        "agent_start",
        "critique",
        "final_plan",
    ]
    workhorse_payload = parsed[3][1]
    critique_payload = parsed[5][1]
    assert isinstance(workhorse_payload["readiness_score"], int)
    EventPlan.model_validate(workhorse_payload["plan"])
    assert isinstance(critique_payload["readiness_score"], int)
    EventPlan.model_validate(critique_payload["plan"])

    final_payload = parsed[-1][1]
    assert final_payload["approved"] is True
    assert isinstance(final_payload["readiness_score"], int)
    assert isinstance(final_payload["score_progression"], list)
    assert all(isinstance(s, int) for s in final_payload["score_progression"])
    EventPlan.model_validate(final_payload["plan"])
    EventPlan.model_validate(final_payload["initial_plan"])


def test_api_plan_falls_back_on_rate_limit():
    from backend.main import app

    req = EventRequest(
        event_type="College Tech Workshop",
        date="2026-12-20",
        budget=25000.0,
        guests=100,
        currency="INR",
    )

    def failing_planner(_req: EventRequest):
        raise RuntimeError("429 RESOURCE_EXHAUSTED: quota exceeded")
        yield  # pragma: no cover

    client = TestClient(app)
    with patch("backend.main.run_event_planner", side_effect=failing_planner):
        resp = client.post("/api/plan", json=req.model_dump())

    assert resp.status_code == 200
    parsed = _parse_sse(resp.text)
    assert len(parsed) >= 4
    assert parsed[-1][0] == "final_plan"

    workhorse_outputs = [
        payload for name, payload in parsed if name == "agent_output" and payload.get("agent") == "Workhorse"
    ]
    critiques = [payload for name, payload in parsed if name == "critique"]
    assert len(workhorse_outputs) == 2
    assert len(critiques) == 2

    for payload in [*workhorse_outputs, *critiques]:
        assert isinstance(payload["readiness_score"], int)
        assert 0 <= payload["readiness_score"] <= 100
        EventPlan.model_validate(payload["plan"])

    final_payload = parsed[-1][1]
    assert isinstance(final_payload["readiness_score"], int)
    assert 0 <= final_payload["readiness_score"] <= 100
    assert isinstance(final_payload["score_progression"], list)
    assert len(final_payload["score_progression"]) == 2
    assert all(isinstance(s, int) and 0 <= s <= 100 for s in final_payload["score_progression"])
    assert final_payload["score_progression"][1] > final_payload["score_progression"][0]
    assert final_payload["readiness_score"] == final_payload["score_progression"][-1]
    EventPlan.model_validate(final_payload["plan"])
    EventPlan.model_validate(final_payload["initial_plan"])


def test_root_serves_frontend_dist_when_built():
    dist_dir = Path(__file__).resolve().parent.parent / "frontend" / "dist"
    dist_index = dist_dir / "index.html"
    if not dist_index.exists():
        pytest.skip("frontend/dist/index.html not built yet")

    from backend.main import app

    client = TestClient(app)
    resp = client.get("/")
    assert resp.status_code == 200
    assert "text/html" in resp.headers.get("content-type", "")
    assert "<div" in resp.text or "<!doctype html>" in resp.text.lower()

    asset_files = list((dist_dir / "assets").glob("*")) if (dist_dir / "assets").is_dir() else []
    assert len(asset_files) > 0, "Expected bundled JS/CSS assets in frontend/dist/assets"
    for asset in asset_files:
        asset_resp = client.get(f"/assets/{asset.name}")
        assert asset_resp.status_code == 200

    missing_api = client.get("/api/nonexistent")
    assert missing_api.status_code == 404
