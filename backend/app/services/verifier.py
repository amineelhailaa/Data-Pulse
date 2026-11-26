"""Deterministic numeric grounding verifier for LLM summaries against DB records."""

from __future__ import annotations

import re
from typing import Any


# Match signed/unsigned integers or decimals (dot or comma), optionally followed by unit cues
NUMBER_PATTERN = re.compile(
    r"(?<![A-Za-z0-9_])([+-]?\d+(?:[.,]\d+)?)\s*(%|pts|MAD|USD|TWh|Billion\s*(?:MAD|USD)|Md\s*MAD)?"
)


def _is_year_token(raw_num: str, unit_cue: str, prefix_slice: str) -> bool:
    """Skip standalone calendar years like 2024 or 2025 unless explicitly cited as a metric value."""
    if "." in raw_num or "," in raw_num or unit_cue:
        return False
    try:
        num = int(raw_num)
    except ValueError:
        return False
    if 1990 <= num <= 2035 and not re.search(r"[:=]\s*$", prefix_slice):
        return True
    return False


def _score_context_match(sentence: str, ev: dict[str, Any]) -> int:
    """Heuristic keyword overlap score between a sentence and an evidence record."""
    lowered = sentence.lower()
    score = 0
    for token in (ev.get("source", ""), ev.get("label", ""), ev.get("code", ""), ev.get("period", "")):
        for word in re.findall(r"[a-z0-9]{3,}", str(token).lower()):
            if word in lowered:
                score += 1
    return score


def verify_summary_against_db(
    summary_text: str,
    evidence: list[dict[str, Any]],
) -> dict[str, Any]:
    """Verify every numeric figure cited in `summary_text` against `evidence` from PostgreSQL."""
    if not evidence:
        return {
            "claims": [],
            "verified_claims": 0,
            "total_claims": 0,
            "grounding_score": 0.0,
            "verification_status": "no_evidence",
        }

    claims: list[dict[str, Any]] = []
    sentences = re.split(r"(?<=[.!?\n])\s+", summary_text)

    for sentence in sentences:
        if not sentence.strip():
            continue
        for match in NUMBER_PATTERN.finditer(sentence):
            raw_num = match.group(1)
            unit_cue = (match.group(2) or "").strip()
            prefix_slice = sentence[max(0, match.start() - 6):match.start()]

            # Skip dates like 2026-11-26 or standalone year references (2024, 2025)
            if match.start() > 0 and sentence[match.start() - 1] == "-":
                # Check if part of YYYY-MM-DD
                if re.match(r"\d{4}-\d{2}-\d{2}", sentence[max(0, match.start() - 5):match.end() + 6]):
                    continue
            if _is_year_token(raw_num, unit_cue, prefix_slice):
                continue

            cited_val = float(raw_num.replace(",", "."))
            cited_text = f"{raw_num} {unit_cue}".strip()

            best_ev: dict[str, Any] | None = None
            best_diff = float("inf")
            best_ctx_score = -1

            # 1. Exact or near-exact numeric match (preferring highest context overlap)
            for ev in evidence:
                ev_val = float(ev["value"])
                diff = abs(cited_val - ev_val)
                ctx_score = _score_context_match(sentence, ev)
                tol_exact = max(0.01, abs(ev_val) * 0.001)
                tol_round = max(0.15, abs(ev_val) * 0.02)

                if diff <= tol_exact:
                    if best_ev is None or ctx_score > best_ctx_score or (ctx_score == best_ctx_score and diff < best_diff):
                        best_ev = ev
                        best_diff = diff
                        best_ctx_score = ctx_score
                elif diff <= tol_round and best_diff > tol_exact:
                    if best_ev is None or ctx_score > best_ctx_score or diff < best_diff:
                        best_ev = ev
                        best_diff = diff
                        best_ctx_score = ctx_score

            if best_ev is not None:
                ev_val = float(best_ev["value"])
                tol_exact = max(0.01, abs(ev_val) * 0.001)
                status = "verified" if best_diff <= tol_exact else "rounded_match"
                claims.append({
                    "cited_text": cited_text,
                    "cited_number": cited_val,
                    "status": status,
                    "matched_metric": best_ev["label"],
                    "matched_source": best_ev["source"],
                    "matched_period": str(best_ev["period"]),
                    "db_value": ev_val,
                    "db_unit": best_ev["unit"],
                    "difference": round(cited_val - ev_val, 4),
                })
                continue

            # 2. Check if the sentence clearly references a known metric but with a wrong number -> mismatch
            ctx_candidates = sorted(
                ((_score_context_match(sentence, ev), ev) for ev in evidence),
                key=lambda pair: pair[0],
                reverse=True,
            )
            if ctx_candidates and ctx_candidates[0][0] >= 2:
                nearest_ev = ctx_candidates[0][1]
                ev_val = float(nearest_ev["value"])
                claims.append({
                    "cited_text": cited_text,
                    "cited_number": cited_val,
                    "status": "mismatch",
                    "matched_metric": nearest_ev["label"],
                    "matched_source": nearest_ev["source"],
                    "matched_period": str(nearest_ev["period"]),
                    "db_value": ev_val,
                    "db_unit": nearest_ev["unit"],
                    "difference": round(cited_val - ev_val, 4),
                })
            else:
                claims.append({
                    "cited_text": cited_text,
                    "cited_number": cited_val,
                    "status": "unverified",
                    "matched_metric": None,
                    "matched_source": None,
                    "matched_period": None,
                    "db_value": None,
                    "db_unit": None,
                    "difference": None,
                })

    total = len(claims)
    verified_count = sum(1 for c in claims if c["status"] in ("verified", "rounded_match"))
    has_mismatch = any(c["status"] == "mismatch" for c in claims)

    if total == 0:
        grounding_score = 100.0
        overall = "no_numeric_claims"
    else:
        grounding_score = round((verified_count / total) * 100.0, 1)
        if verified_count == total:
            overall = "verified"
        elif has_mismatch:
            overall = "mismatch_detected"
        else:
            overall = "partial_verification"

    return {
        "claims": claims,
        "verified_claims": verified_count,
        "total_claims": total,
        "grounding_score": grounding_score,
        "verification_status": overall,
    }
