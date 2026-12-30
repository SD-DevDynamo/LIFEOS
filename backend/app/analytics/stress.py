"""Stress check-ins. Pure scoring functions, no database.

Two kinds:
- "daily": six quick questions about today, scored 0-100. Written for LifeOS;
  a self-reflection aid, not a validated clinical scale.
- "pss10": the 10-item Perceived Stress Scale (Cohen, Kamarck & Mermelstein,
  1983), about the last month, scored 0-40 with the commonly used bands
  0-13 low, 14-26 moderate, 27-40 high. Free for non-commercial use.

Every answer is 0-4. Items marked `reverse` are positive statements and are
scored 4 - answer.
"""

from dataclasses import dataclass
from typing import Literal

Kind = Literal["daily", "pss10"]
Level = Literal["low", "moderate", "high"]


@dataclass(frozen=True)
class Question:
    text: str
    reverse: bool = False


DAILY_SCALE = ["Not at all", "A little", "Somewhat", "Quite a bit", "Very much"]
DAILY_QUESTIONS = [
    Question("How much pressure did you feel today?"),
    Question("How much did you worry or overthink today?"),
    Question("How tense, irritable or on edge did you feel?"),
    Question("How well could you handle what came up today?", reverse=True),
    Question("How much did you get to rest or relax?", reverse=True),
    Question("How supported or connected did you feel?", reverse=True),
]

PSS_SCALE = ["Never", "Almost never", "Sometimes", "Fairly often", "Very often"]
PSS_QUESTIONS = [
    Question("been upset because of something that happened unexpectedly?"),
    Question("felt that you were unable to control the important things in your life?"),
    Question('felt nervous and "stressed"?'),
    Question("felt confident about your ability to handle your personal problems?", reverse=True),
    Question("felt that things were going your way?", reverse=True),
    Question("found that you could not cope with all the things that you had to do?"),
    Question("been able to control irritations in your life?", reverse=True),
    Question("felt that you were on top of things?", reverse=True),
    Question("been angered because of things that were outside of your control?"),
    Question("felt difficulties were piling up so high that you could not overcome them?"),
]


def questions_for(kind: Kind) -> list[Question]:
    return DAILY_QUESTIONS if kind == "daily" else PSS_QUESTIONS


def _raw(kind: Kind, answers: list[int]) -> int:
    qs = questions_for(kind)
    if len(answers) != len(qs):
        raise ValueError(f"Expected {len(qs)} answers, got {len(answers)}.")
    if any(a not in (0, 1, 2, 3, 4) for a in answers):
        raise ValueError("Each answer must be between 0 and 4.")
    return sum(4 - a if q.reverse else a for q, a in zip(qs, answers, strict=True))


def score(kind: Kind, answers: list[int]) -> tuple[int, Level]:
    """(score, level). Daily: 0-100. PSS-10: 0-40."""
    raw = _raw(kind, answers)
    if kind == "pss10":
        level: Level = "low" if raw <= 13 else "moderate" if raw <= 26 else "high"
        return raw, level
    pct = round(raw / (4 * len(DAILY_QUESTIONS)) * 100)
    level = "low" if pct < 34 else "moderate" if pct < 67 else "high"
    return pct, level


# Small, specific, non-medical suggestions keyed by the biggest contributor.
DAILY_TIPS = [
    "Pick the one thing that matters most tomorrow and let the rest wait.",
    "Try writing your worries down for five minutes, then close the notebook.",
    "A short walk or a few slow breaths can take the edge off.",
    "Break the next thing into a step small enough to start in two minutes.",
    "Block 20 minutes tonight for something restful, with your phone away.",
    "Message someone you trust, even just to say hello.",
]


def top_tip(answers: list[int]) -> str:
    """The tip for the item that added the most stress today."""
    contributions = [
        4 - a if q.reverse else a for q, a in zip(DAILY_QUESTIONS, answers, strict=True)
    ]
    return DAILY_TIPS[contributions.index(max(contributions))]
