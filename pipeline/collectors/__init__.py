"""Collector registry for Morocco Data Pulse."""

from pipeline.collectors.bkam import collect_bkam
from pipeline.collectors.casablanca_bourse import collect_casablanca_bourse
from pipeline.collectors.datagov_ma import collect_datagov_ma
from pipeline.collectors.imf import collect_imf
from pipeline.collectors.national_portals import collect_national_portals
from pipeline.collectors.world_bank import collect_world_bank

__all__ = [
    "collect_world_bank",
    "collect_imf",
    "collect_datagov_ma",
    "collect_bkam",
    "collect_casablanca_bourse",
    "collect_national_portals",
]
