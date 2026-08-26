"""One adapter per raw dataset. Each returns List[StartupRecord].

An adapter receives either a single path or, for a source that arrived as
several overlapping exports, a list of paths (see config.SOURCES).
"""
from .startups_52k import load as load_startups_52k
from .yc_companies import load as load_yc_companies
from .yc_rich import load as load_yc_rich
from .unicorns import load as load_unicorns
from .ai_companies import load as load_ai_companies
from .crunchbase_startups import load as load_crunchbase_startups
from .crunchbase_companies import load as load_crunchbase_companies
from .crunchbase_acquisitions import load as load_crunchbase_acquisitions
from .producthunt import load as load_producthunt
# --- v3 ---------------------------------------------------------------------
from .layoffs import load as load_layoffs
from .shark_tank import load as load_shark_tank
from .world_startups import load as load_world_startups
from .yc_2025 import load as load_yc_2025
from .yc_recent import load as load_yc_recent
from .india_funding import load as load_india_funding
from .scale_evidence import (
    load_saas_top100, load_emerging_unicorns, load_mega_deals_2023,
    load_bigtech_acquisitions, load_unicorn_enrich, load_startup_failures,
)

ADAPTERS = {
    "startups_52k": load_startups_52k,
    "yc_companies": load_yc_companies,
    "yc_rich": load_yc_rich,
    "unicorns": load_unicorns,
    "ai_companies": load_ai_companies,
    "crunchbase_startups": load_crunchbase_startups,
    "crunchbase_companies": load_crunchbase_companies,
    "crunchbase_acquisitions": load_crunchbase_acquisitions,
    "producthunt": load_producthunt,
    # --- v3: failure / distress evidence ---
    "layoffs": load_layoffs,
    "startup_failures": load_startup_failures,
    # --- v3: pitch outcome evidence ---
    "shark_tank": load_shark_tank,
    # --- v3: coverage ---
    "world_startups": load_world_startups,
    "yc_2025": load_yc_2025,
    "yc_recent": load_yc_recent,
    "india_funding": load_india_funding,
    # --- v3: scale / outcome enrichment ---
    "saas_top100": load_saas_top100,
    "emerging_unicorns": load_emerging_unicorns,
    "mega_deals_2023": load_mega_deals_2023,
    "bigtech_acquisitions": load_bigtech_acquisitions,
    "unicorn_enrich": load_unicorn_enrich,
}
