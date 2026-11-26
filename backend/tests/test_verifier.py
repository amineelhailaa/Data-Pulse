"""Unit tests for the Gemini summary numeric grounding verifier."""

from backend.app.services.verifier import verify_summary_against_db


SAMPLE_EVIDENCE = [
    {
        "code": "HCP_GDP_GROWTH",
        "label": "National Real GDP Growth (HCP %)",
        "source": "HCP",
        "period": "2025",
        "value": 3.8,
        "unit": "%",
    },
    {
        "code": "FX_EUR_MAD",
        "label": "EUR/MAD Exchange Rate (Mid)",
        "source": "Bank Al-Maghrib",
        "period": "2026-11-26",
        "value": 10.73,
        "unit": "MAD",
    },
    {
        "code": "MEM_RENEWABLE_SHARE",
        "label": "Renewable Installed Capacity Share (%)",
        "source": "Ministry of Energy",
        "period": "2025",
        "value": 46.5,
        "unit": "%",
    },
    {
        "code": "MASI",
        "label": "Moroccan All Shares Index",
        "source": "Bourse de Casablanca",
        "period": "2026-11-26",
        "value": 14518.6,
        "unit": "pts",
    },
]


def test_verifier_confirms_exact_and_rounded_db_figures():
    summary = (
        "### Macroéconomie\n"
        "- En 2025, la croissance du PIB selon le HCP atteint **3,8 %**.\n"
        "- Le taux EUR/MAD de Bank Al-Maghrib s'établit à **10.73 MAD**, "
        "la part des énergies renouvelables (Ministry of Energy) atteint **46.5 %**, "
        "et l'indice MASI clôture à **14 518,6 points**."
    )
    result = verify_summary_against_db(summary, SAMPLE_EVIDENCE)

    assert result["total_claims"] == 4
    assert result["verified_claims"] == 4
    assert result["grounding_score"] == 100.0
    assert result["verification_status"] == "verified"


def test_verifier_flags_hallucinated_mismatch():
    summary = (
        "En 2025, la croissance du PIB selon le HCP atteint 9.4 %. "
        "Le taux EUR/MAD de Bank Al-Maghrib s'établit à 10.73 MAD."
    )
    result = verify_summary_against_db(summary, SAMPLE_EVIDENCE)

    statuses = [c["status"] for c in result["claims"]]
    assert "mismatch" in statuses
    assert "verified" in statuses
    assert result["verification_status"] == "mismatch_detected"
    assert result["grounding_score"] == 50.0
