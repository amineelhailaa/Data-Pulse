"""Direct Google Gemini API client (free tier via Google AI Studio REST endpoint)."""

from __future__ import annotations

import json
from typing import Any

import httpx


GEMINI_ENDPOINT_TEMPLATE = (
    "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
)


def build_grounded_prompt(evidence: list[dict[str, Any]], topic: str, language: str) -> str:
    lang_label = "French" if language == "fr" else "English"
    evidence_json = json.dumps(evidence, ensure_ascii=False, indent=2)
    return (
        f"You are an economic data analyst writing a concise executive brief in {lang_label} "
        f"about Morocco ({topic}).\n"
        "STRICT RULES:\n"
        "1. Use ONLY the exact numeric facts provided in the JSON evidence below.\n"
        "2. Never invent, extrapolate, or estimate any number not present in the evidence.\n"
        "3. Cite exact numbers with their period and source (e.g., HCP, Bank Al-Maghrib, World Bank, IMF, "
        "Office des Changes, Bourse de Casablanca, Ministry of Energy).\n"
        "4. Write 3 to 5 concise bullet points or short paragraphs.\n\n"
        f"DATABASE EVIDENCE:\n{evidence_json}\n"
    )


def generate_gemini_summary(
    evidence: list[dict[str, Any]],
    topic: str,
    language: str,
    api_key: str,
    model: str = "gemini-2.5-flash",
    timeout: float = 25.0,
) -> tuple[str, str, str]:
    """Call Gemini REST API directly, or return a grounded fallback if no API key is configured.

    Returns `(summary_text, model_used, provider_mode)`.
    """
    if not api_key.strip():
        return _build_no_key_summary(evidence, topic, language), f"{model} (key not set)", "grounded_fallback_no_key"

    prompt = build_grounded_prompt(evidence, topic, language)
    url = GEMINI_ENDPOINT_TEMPLATE.format(model=model)
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.1,
            "maxOutputTokens": 600,
        },
    }
    headers = {
        "x-goog-api-key": api_key.strip(),
        "Content-Type": "application/json",
    }

    with httpx.Client(timeout=timeout) as client:
        response = client.post(url, headers=headers, json=payload)
        response.raise_for_status()
        data = response.json()

    candidates = data.get("candidates", [])
    if not candidates:
        raise ValueError(f"Gemini returned no candidates: {data}")

    parts = candidates[0].get("content", {}).get("parts", [])
    text = "".join(p.get("text", "") for p in parts).strip()
    if not text:
        raise ValueError("Gemini returned empty summary text")

    return text, model, "gemini_api"


def _build_no_key_summary(evidence: list[dict[str, Any]], topic: str, language: str) -> str:
    """Deterministic grounded summary when GEMINI_API_KEY is not configured yet."""
    top_items = evidence[:6]
    if language == "fr":
        lines = [
            f"Synthèse factuelle ({topic}) basée directement sur les données vérifiées en base PostgreSQL :"
        ]
        for item in top_items:
            lines.append(
                f"- {item['label']} ({item['source']}, {item['period']}) : {item['value']} {item['unit']}."
            )
        lines.append("Note : configurez GEMINI_API_KEY pour activer la rédaction générative via Google Gemini.")
        return "\n".join(lines)

    lines = [
        f"Factual brief ({topic}) grounded directly in verified database records:"
    ]
    for item in top_items:
        lines.append(
            f"- {item['label']} ({item['source']}, {item['period']}): {item['value']} {item['unit']}."
        )
    lines.append("Note: set GEMINI_API_KEY in .env to enable generative drafting via Google Gemini.")
    return "\n".join(lines)
