"""Unit tests for the Pandas cleaning and data quality pipeline."""

from pipeline.cleaning.transformer import (
    CleaningReport,
    clean_fx_rates,
    clean_indicators,
    compute_quality_score,
)


def test_clean_indicators_normalizes_french_decimals_and_deduplicates():
    report = CleaningReport()
    raw = [
        {
            "source": "HCP",
            "indicator_code": "HCP_GDP_GROWTH",
            "indicator_name": "GDP Growth",
            "category": "Macroeconomy",
            "period": "2025",
            "period_type": "annual",
            "value": "3,80 ",
            "unit": "%",
            "data_origin": "reference_snapshot",
            "collected_at": "2025-12-01T00:00:00Z",
        },
        {
            "source": "HCP",
            "indicator_code": "HCP_GDP_GROWTH",
            "indicator_name": "GDP Growth",
            "category": "Macroeconomy",
            "period": "2025",
            "period_type": "annual",
            "value": "3.95",
            "unit": "%",
            "data_origin": "live_api",
            "collected_at": "2025-12-02T00:00:00Z",
        },
        {
            "source": "HCP",
            "indicator_code": "HCP_CPI_YOY",
            "indicator_name": "CPI",
            "category": "Prices",
            "period": "2025",
            "period_type": "annual",
            "value": None,
            "unit": "",
            "data_origin": "live_api",
            "collected_at": "2025-12-02T00:00:00Z",
        },
    ]

    cleaned = clean_indicators(raw, report)
    score = compute_quality_score(report)

    assert len(cleaned) == 1
    assert cleaned[0]["value"] == 3.95
    assert cleaned[0]["data_origin"] == "live_api"
    assert report.duplicates_removed == 1
    assert report.nulls_fixed == 1
    assert 0.0 < score <= 100.0


def test_clean_fx_rates_imputes_mid_and_orders_buy_sell():
    report = CleaningReport()
    raw = [
        {
            "rate_date": "2026-11-25",
            "currency": "eur",
            "buy_rate": "10,81",
            "sell_rate": "10,65",
            "mid_rate": None,
            "source": "Bank Al-Maghrib",
            "data_origin": "live_scrape",
            "collected_at": "2026-11-25T10:00:00Z",
        },
        {
            "rate_date": "2026-11-25",
            "currency": "BAD",
            "buy_rate": -1.0,
            "sell_rate": 2.0,
            "mid_rate": 1.0,
            "source": "Bank Al-Maghrib",
            "data_origin": "live_scrape",
            "collected_at": "2026-11-25T10:00:00Z",
        },
    ]

    cleaned = clean_fx_rates(raw, report)
    assert len(cleaned) == 1
    assert cleaned[0]["currency"] == "EUR"
    assert cleaned[0]["buy_rate"] == 10.65
    assert cleaned[0]["sell_rate"] == 10.81
    assert cleaned[0]["mid_rate"] == 10.73
    assert report.invalid_rows_dropped == 1
