from __future__ import annotations

import json
import sys
from pathlib import Path

from dotenv import load_dotenv

# Allow running directly as `python backend/test_loop.py` from repo root.
ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from backend.agents import run_event_planner
from backend.schemas import EventRequest


def main() -> None:
    load_dotenv(ROOT_DIR / ".env")

    request = EventRequest(
        event_type="College Tech Workshop",
        date="2026-12-20",
        budget=15000.0,
        guests=100,
    )

    print("=== The Agent Trio: Event Planner Test Loop ===")
    print(f"Request: {request.model_dump()}\n")

    for event in run_event_planner(request):
        event_type = event["event"]

        if event_type == "agent_start":
            print(f"[agent_start] {event['agent']} (iter={event['iteration']}): {event['message']}")

        elif event_type == "agent_output":
            agent = event["agent"]
            data = event["data"]
            if agent == "Mastermind":
                print(
                    f"[agent_output] Mastermind: {len(data['constraints'])} constraints, "
                    f"{len(data['subtasks'])} subtasks"
                )
            elif agent == "Workhorse":
                print(
                    f"[agent_output] Workhorse (iter={event['iteration']}): "
                    f"{len(data['schedule'])} schedule slots, "
                    f"{len(data['budget_items'])} budget items, "
                    f"total_budget={data['total_budget']:.2f}, "
                    f"{len(data['checklist'])} checklist tasks"
                )

        elif event_type == "critique":
            critique = event["data"]
            print(
                f"[critique] Devil's Advocate (iter={event['iteration']}): "
                f"approved={critique['approved']}, issues={len(critique['issues'])}"
            )
            for issue in critique["issues"]:
                print(f"   - {issue}")

        elif event_type == "revision_triggered":
            print(f"[revision_triggered] {event['message']}\n")

        elif event_type == "final_plan":
            print("\n=== FINAL PLAN ===")
            print(
                f"Approved: {event['approved']} | "
                f"Iterations: {event['iterations']} | "
                f"Revisions Used: {event['revisions_used']}"
            )
            print(json.dumps(event["plan"], indent=2))
            if event["critique"]["issues"]:
                print("\nRemaining Critique Issues:")
                for issue in event["critique"]["issues"]:
                    print(f"   - {issue}")


if __name__ == "__main__":
    main()
