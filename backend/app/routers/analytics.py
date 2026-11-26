"""Analytics endpoints exposing cleaned Moroccan macro, FX, market, and CKAN data."""

from __future__ import annotations

from fastapi import APIRouter, Query
from sqlalchemy import desc, select

from backend.app.config import get_backend_settings
from backend.app.schemas import (
    CkanDatasetOut,
    FxRateOut,
    IndicatorOut,
    KpiItem,
    MarketIndexOut,
    OverviewResponse,
)
from pipeline.db.models import CkanDataset, FxRate, MacroIndicator, MarketIndex, PipelineRun
from pipeline.db.repository import create_db_engine, get_latest_indicators_by_code, get_session

router = APIRouter(prefix="/api", tags=["analytics"])


def _engine():
    return create_db_engine(get_backend_settings().database_url)


@router.get("/overview", response_model=OverviewResponse)
def get_overview() -> OverviewResponse:
    with get_session(_engine()) as session:
        latest_ind = get_latest_indicators_by_code(session)
        ind_map = {(r.source, r.indicator_code): r for r in latest_ind}

        latest_fx_rows = session.execute(
            select(FxRate).order_by(desc(FxRate.rate_date))
        ).scalars().all()
        fx_latest: dict[str, FxRate] = {}
        fx_prev: dict[str, FxRate] = {}
        for row in latest_fx_rows:
            if row.currency not in fx_latest:
                fx_latest[row.currency] = row
            elif row.currency not in fx_prev:
                fx_prev[row.currency] = row

        masi_rows = session.execute(
            select(MarketIndex).where(MarketIndex.index_code == "MASI").order_by(desc(MarketIndex.trade_date))
        ).scalars().all()
        latest_masi = masi_rows[0] if masi_rows else None

        latest_run = session.execute(
            select(PipelineRun).order_by(desc(PipelineRun.started_at))
        ).scalars().first()

        sources = {r.source for r in latest_ind} | {r.source for r in fx_latest.values()}
        if latest_masi:
            sources.add(latest_masi.source)

        kpis: list[KpiItem] = []

        def add_ind_kpi(key: str, label: str, candidates: list[tuple[str, str]]):
            for src, code in candidates:
                row = ind_map.get((src, code))
                if row is not None:
                    kpis.append(KpiItem(
                        key=key,
                        label=label,
                        value=row.value,
                        unit=row.unit,
                        period=row.period,
                        source=row.source,
                        data_origin=row.data_origin,
                    ))
                    return

        add_ind_kpi("gdp_growth", "GDP Growth (Morocco)", [
            ("HCP", "HCP_GDP_GROWTH"),
            ("IMF", "NGDP_RPCH"),
            ("World Bank", "NY.GDP.MKTP.KD.ZG"),
        ])
        add_ind_kpi("inflation", "Inflation (CPI YoY)", [
            ("HCP", "HCP_CPI_YOY"),
            ("IMF", "PCPIPCH"),
            ("World Bank", "FP.CPI.TOTL.ZG"),
        ])
        add_ind_kpi("key_rate", "BKAM Policy Rate", [("Bank Al-Maghrib", "BKAM_KEY_RATE")])
        add_ind_kpi("renewable_share", "Renewable Capacity Share", [("Ministry of Energy", "MEM_RENEWABLE_SHARE")])
        add_ind_kpi("mre_remittances", "MRE Remittances", [("Office des Changes", "OC_MRE_REMITTANCES")])

        for ccy in ("EUR", "USD"):
            fx = fx_latest.get(ccy)
            if fx is not None:
                prev = fx_prev.get(ccy)
                delta = round(fx.mid_rate - prev.mid_rate, 4) if prev else None
                kpis.append(KpiItem(
                    key=f"fx_{ccy.lower()}",
                    label=f"{ccy} / MAD",
                    value=fx.mid_rate,
                    unit="MAD",
                    period=fx.rate_date,
                    source=fx.source,
                    data_origin=fx.data_origin,
                    delta=delta,
                ))

        if latest_masi is not None:
            kpis.append(KpiItem(
                key="masi",
                label="MASI Index",
                value=latest_masi.value,
                unit="pts",
                period=latest_masi.trade_date,
                source=latest_masi.source,
                data_origin=latest_masi.data_origin,
                delta=latest_masi.change_pct,
            ))

        return OverviewResponse(
            kpis=kpis,
            latest_quality_score=latest_run.quality_score if latest_run else None,
            last_updated=latest_run.finished_at.isoformat() if latest_run and latest_run.finished_at else None,
            sources_count=len(sources),
        )


@router.get("/indicators", response_model=list[IndicatorOut])
def list_indicators(
    source: str | None = Query(default=None),
    category: str | None = Query(default=None),
    indicator_code: str | None = Query(default=None),
) -> list[IndicatorOut]:
    with get_session(_engine()) as session:
        stmt = select(MacroIndicator)
        if source:
            stmt = stmt.where(MacroIndicator.source == source)
        if category:
            stmt = stmt.where(MacroIndicator.category == category)
        if indicator_code:
            stmt = stmt.where(MacroIndicator.indicator_code == indicator_code)
        stmt = stmt.order_by(MacroIndicator.period, MacroIndicator.source, MacroIndicator.indicator_code)
        rows = session.execute(stmt).scalars().all()
        return [
            IndicatorOut(
                source=r.source,
                indicator_code=r.indicator_code,
                indicator_name=r.indicator_name,
                category=r.category,
                period=r.period,
                period_type=r.period_type,
                value=r.value,
                unit=r.unit,
                data_origin=r.data_origin,
                collected_at=r.collected_at,
            )
            for r in rows
        ]


@router.get("/fx-rates", response_model=list[FxRateOut])
def list_fx_rates(currency: str | None = Query(default=None)) -> list[FxRateOut]:
    with get_session(_engine()) as session:
        stmt = select(FxRate)
        if currency:
            stmt = stmt.where(FxRate.currency == currency.upper())
        stmt = stmt.order_by(FxRate.rate_date, FxRate.currency)
        rows = session.execute(stmt).scalars().all()
        return [
            FxRateOut(
                rate_date=r.rate_date,
                currency=r.currency,
                buy_rate=r.buy_rate,
                sell_rate=r.sell_rate,
                mid_rate=r.mid_rate,
                source=r.source,
                data_origin=r.data_origin,
            )
            for r in rows
        ]


@router.get("/market", response_model=list[MarketIndexOut])
def list_market_indices(index_code: str | None = Query(default=None)) -> list[MarketIndexOut]:
    with get_session(_engine()) as session:
        stmt = select(MarketIndex)
        if index_code:
            stmt = stmt.where(MarketIndex.index_code == index_code.upper())
        stmt = stmt.order_by(MarketIndex.trade_date, MarketIndex.index_code)
        rows = session.execute(stmt).scalars().all()
        return [
            MarketIndexOut(
                trade_date=r.trade_date,
                index_code=r.index_code,
                index_name=r.index_name,
                value=r.value,
                change_pct=r.change_pct,
                volume_mad=r.volume_mad,
                source=r.source,
                data_origin=r.data_origin,
            )
            for r in rows
        ]


@router.get("/datasets", response_model=list[CkanDatasetOut])
def list_ckan_datasets() -> list[CkanDatasetOut]:
    with get_session(_engine()) as session:
        rows = session.execute(select(CkanDataset).order_by(CkanDataset.title)).scalars().all()
        return [
            CkanDatasetOut(
                dataset_id=r.dataset_id,
                title=r.title,
                organization=r.organization,
                category=r.category,
                resource_count=r.resource_count,
                formats=r.formats,
                last_modified=r.last_modified,
                url=r.url,
                data_origin=r.data_origin,
            )
            for r in rows
        ]
