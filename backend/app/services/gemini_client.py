"""Direct LLM REST clients for Groq (OpenAI-compatible) and Google Gemini."""

from __future__ import annotations

import json
from typing import Any

import httpx


GEMINI_ENDPOINT_TEMPLATE = (
    "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
)
DEFAULT_GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"


class LLMNotConfiguredError(RuntimeError):
    """Raised when no LLM provider API key is configured in the environment."""


def get_configured_providers(
    llm_provider: str = "auto",
    groq_api_key: str = "",
    groq_model: str = "openai/gpt-oss-120b",
    gemini_api_key: str = "",
    gemini_model: str = "gemini-2.5-flash",
) -> dict[str, Any]:
    """Return dynamically discovered LLM providers and active default from environment."""
    providers: list[dict[str, str]] = []
    if groq_api_key.strip():
        providers.append({"id": "groq", "label": "Groq", "default_model": groq_model})
    if gemini_api_key.strip():
        providers.append({"id": "gemini", "label": "Google Gemini", "default_model": gemini_model})

    normalized = llm_provider.strip().lower()
    active: dict[str, str] | None = None
    if normalized in ("groq", "gemini"):
        active = next((p for p in providers if p["id"] == normalized), None)
    if active is None and providers:
        active = providers[0]

    return {
        "configured": len(providers) > 0,
        "active_provider": active["id"] if active else None,
        "active_model": active["default_model"] if active else None,
        "providers": providers,
    }


def build_grounded_prompt(evidence: list[dict[str, Any]], topic: str, language: str) -> str:
    lang_label = "French" if language == "fr" else "English"
    evidence_json = json.dumps(evidence, ensure_ascii=False, indent=2)
    return (
        f"You are a senior macroeconomic analyst writing an executive intelligence brief in {lang_label} "
        f"on Morocco ({topic}).\n"
        "STRICT GROUNDING & FORMATTING RULES:\n"
        "1. Use ONLY the exact numeric values present in the JSON evidence below. Never invent, estimate, "
        "sum, subtract, or extrapolate any number not explicitly in the JSON.\n"
        "2. Organize the brief into 3 to 4 clean sections using Markdown level-3 headings (### Section Title).\n"
        "3. Under each heading, write 1 to 2 concise bullet points (`- ...`). Bold ONLY short metric labels, "
        "not entire phrases or parenthetical citations.\n"
        "4. Write numbers plainly without spaces inside digits (e.g. `14518.6` or `3.8 %`) and cite `(Source, Period)` after the figure.\n"
        "5. Do not add introductory filler or disclaimers.\n\n"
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
    text = str(choice.get("message", {}).get("content") or "").strip()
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
    """Call Gemini REST API directly."""
    if not api_key.strip():
        raise LLMNotConfiguredError("GEMINI_API_KEY is not configured.")

    prompt = build_grounded_prompt(evidence, topic, language)
    url = GEMINI_ENDPOINT_TEMPLATE.format(model=model)
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.1,
            "maxOutputTokens": 900,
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
    """Route summary generation dynamically to a configured LLM provider."""
    normalized = provider.strip().lower()
    has_groq = bool(groq_api_key.strip())
    has_gemini = bool(gemini_api_key.strip())

    if normalized == "groq":
        if not has_groq:
            raise LLMNotConfiguredError("GROQ_API_KEY is not configured in .env.")
        return generate_groq_summary(
            evidence=evidence,
            topic=topic,
            language=language,
            api_key=groq_api_key,
            model=groq_model,
            api_url=groq_api_url,
            timeout=timeout,
        )

    if normalized == "gemini":
        if not has_gemini:
            raise LLMNotConfiguredError("GEMINI_API_KEY is not configured in .env.")
        return generate_gemini_summary(
            evidence=evidence,
            topic=topic,
            language=language,
            api_key=gemini_api_key,
            model=gemini_model,
            timeout=timeout,
        )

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

    if has_gemini:
        return generate_gemini_summary(
            evidence=evidence,
            topic=topic,
            language=language,
            api_key=gemini_api_key,
            model=gemini_model,
            timeout=timeout,
        )

    raise LLMNotConfiguredError(
        "No LLM provider configured. Add GROQ_API_KEY or GEMINI_API_KEY to .env."
    )
