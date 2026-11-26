"""Direct LLM REST clients for Groq (OpenAI-compatible) and Google Gemini."""

from __future__ import annotations

import json
from typing import Any

import httpx


GEMINI_ENDPOINT_TEMPLATE = (
    "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
)
DEFAULT_GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"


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


def generate_groq_summary(
    evidence: list[dict[str, Any]],
    topic: str,
    language: str,
    api_key: str,
    model: str = "openai/gpt-oss-120b",
    api_url: str = DEFAULT_GROQ_URL,
    timeout: float = 25.0,
) -> tuple[str, str, str]:
    """Call Groq OpenAI-compatible chat completions endpoint."""
    prompt = build_grounded_prompt(evidence, topic, language)
    payload: dict[str, Any] = {
        "model": model,
        "messages": [{"role": "user", "content": prompt}],
        "temperature": 0.1,
        "max_completion_tokens": 2500,
    }
    if "gpt-oss" in model.lower():
        payload["reasoning_effort"] = "low"
    headers = {
        "Authorization": f"Bearer {api_key.strip()}",
        "Content-Type": "application/json",
    }

    with httpx.Client(timeout=timeout) as client:
        response = client.post(api_url, headers=headers, json=payload)
        response.raise_for_status()
        data = response.json()

    choices = data.get("choices", [])
    if not choices:
        raise ValueError(f"Groq returned no choices: {data}")

    choice = choices[0]
    message = choice.get("message", {})
    text = str(message.get("content") or "").strip()
    if not text:
        finish_reason = choice.get("finish_reason")
        raise ValueError(f"Groq returned empty summary text (finish_reason={finish_reason})")

    return text, model, "groq_api"


def generate_gemini_summary(
    evidence: list[dict[str, Any]],
    topic: str,
    language: str,
    api_key: str,
    model: str = "gemini-2.5-flash",
    timeout: float = 25.0,
) -> tuple[str, str, str]:
    """Call Gemini REST API directly, or return a grounded fallback if no API key is configured."""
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


def generate_summary(
    evidence: list[dict[str, Any]],
    topic: str,
    language: str,
    provider: str = "auto",
    groq_api_key: str = "",
    groq_model: str = "openai/gpt-oss-120b",
    groq_api_url: str = DEFAULT_GROQ_URL,
    gemini_api_key: str = "",
    gemini_model: str = "gemini-2.5-flash",
    timeout: float = 25.0,
) -> tuple[str, str, str]:
    """Route summary generation to Groq, Gemini, or grounded fallback."""
    normalized = provider.strip().lower()
    has_groq = bool(groq_api_key.strip())
    has_gemini = bool(gemini_api_key.strip())

    if normalized == "groq" or (normalized == "auto" and has_groq):
        if has_groq:
            return generate_groq_summary(
                evidence=evidence,
                topic=topic,
                language=language,
                api_key=groq_api_key,
                model=groq_model,
                api_url=groq_api_url,
                timeout=timeout,
            )

    if normalized == "gemini" or (normalized == "auto" and has_gemini):
        if has_gemini:
            return generate_gemini_summary(
                evidence=evidence,
                topic=topic,
                language=language,
                api_key=gemini_api_key,
                model=gemini_model,
                timeout=timeout,
            )

    active_model = groq_model if normalized == "groq" else gemini_model
    return _build_no_key_summary(evidence, topic, language), f"{active_model} (key not set)", "grounded_fallback_no_key"


def _build_no_key_summary(evidence: list[dict[str, Any]], topic: str, language: str) -> str:
    """Deterministic grounded summary when no LLM API key is configured yet."""
    top_items = evidence[:6]
    if language == "fr":
        lines = [
            f"Synthèse factuelle ({topic}) basée directement sur les données vérifiées en base PostgreSQL :"
        ]
        for item in top_items:
            lines.append(
                f"- {item['label']} ({item['source']}, {item['period']}) : {item['value']} {item['unit']}."
            )
        lines.append("Note : configurez GROQ_API_KEY ou GEMINI_API_KEY dans .env pour activer la rédaction générative.")
        return "\n".join(lines)

    lines = [
        f"Factual brief ({topic}) grounded directly in verified database records:"
    ]
    for item in top_items:
        lines.append(
            f"- {item['label']} ({item['source']}, {item['period']}): {item['value']} {item['unit']}."
        )
    lines.append("Note: set GROQ_API_KEY or GEMINI_API_KEY in .env to enable generative drafting.")
    return "\n".join(lines)
