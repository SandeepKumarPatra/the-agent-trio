from __future__ import annotations

from pydantic import BaseModel, Field, field_validator


class EventRequest(BaseModel):
    event_type: str = Field(..., description="Type or theme of the event.")
    date: str = Field(..., description="Target date for the event.")
    budget: float = Field(..., description="Maximum total budget allowed for the event.")
    guests: int = Field(..., description="Expected number of guests/attendees.")
    currency: str = Field(default="INR", description="Currency code ('INR' or 'USD').")

    @field_validator("currency", mode="before")
    @classmethod
    def _normalize_currency(cls, value: object) -> str:
        if value is None:
            return "INR"
        if not isinstance(value, str):
            raise ValueError("currency must be 'INR' or 'USD'.")
        normalized = value.strip().upper()
        if normalized not in {"INR", "USD"}:
            raise ValueError("currency must be 'INR' or 'USD'.")
        return normalized


class ScheduleItem(BaseModel):
    start_time: str = Field(..., description="Start time in 24-hour HH:MM format (e.g., 09:00).")
    end_time: str = Field(..., description="End time in 24-hour HH:MM format (e.g., 10:30).")
    title: str = Field(..., description="Title of the scheduled session or activity.")
    notes: str = Field(..., description="Operational details, logistics, or notes for this slot.")


class BudgetItem(BaseModel):
    category: str = Field(..., description="Budget category (e.g., Venue, Catering, AV, Marketing).")
    item: str = Field(..., description="Specific line item description.")
    cost: float = Field(..., description="Estimated cost for this line item.")


class ChecklistItem(BaseModel):
    task: str = Field(..., description="Actionable preparation or execution task.")
    owner: str = Field(..., description="Role or person responsible for the task.")
    done: bool = Field(default=False, description="Whether the task is completed.")


class EventPlan(BaseModel):
    schedule: list[ScheduleItem] = Field(..., description="Chronological event schedule.")
    budget_items: list[BudgetItem] = Field(..., description="Itemized budget breakdown.")
    total_budget: float = Field(..., description="Exact sum of all budget_items costs.")
    checklist: list[ChecklistItem] = Field(..., description="Actionable preparation checklist.")


class Critique(BaseModel):
    approved: bool = Field(..., description="True only when issues is empty.")
    issues: list[str] = Field(default_factory=list, description="List of prefixed issues found.")


class MastermindBrief(BaseModel):
    """Structured constraints and subtasks produced by Mastermind for Workhorse."""

    summary: str = Field(..., description="Concise strategic framing for the event.")
    constraints: list[str] = Field(..., description="Hard numerical, logistical, and timing constraints.")
    subtasks: list[str] = Field(..., description="Concrete planning subtasks Workhorse must address.")
    budget_guidance: list[str] = Field(..., description="Target budget priorities and cost-saving levers.")


class QualitativeAudit(BaseModel):
    """Qualitative risks returned by Devil's Advocate LLM audit."""

    issues: list[str] = Field(
        default_factory=list,
        description="Qualitative, logistical, or realism issues prefixed with [AI Critique].",
    )
