"""archive (8)/AI_Companies.csv - 3,100 AI *service providers*.

Important: these are agencies/consultancies, not product startups. They are
tagged record_type='agency' so the report can count them as ecosystem
evidence (money is being spent on AI build-out) without treating them as
product competitors.
"""
from __future__ import annotations
import pandas as pd
from ..schema import StartupRecord
from ..parsers import parse_money, parse_location, parse_employee_band
from .base import clean_text, clean_name, make_id, build_text_blob

SOURCE = "Clutch AI Service Companies"


def load(path) -> list[StartupRecord]:
    df = pd.read_csv(path, low_memory=False)
    out = []
    for _, r in df.iterrows():
        name = clean_name(r.get("Company_Name"))
        if not name:
            continue
        city, country = parse_location(r.get("Location"))
        employees = parse_employee_band(r.get("Number of Employees"))
        min_proj = parse_money(r.get("Minimum Project Size"))
        focus = clean_text(r.get("Percent AI Service Focus"), 12)
        desc = (f"{name} is an artificial intelligence and machine learning "
                f"services company"
                + (f" based in {city}" if city else "")
                + (f" with roughly {employees} employees" if employees else "")
                + (f", {focus} focused on AI services" if focus else "") + ".")
        out.append(StartupRecord(
            startup_name=name,
            source=SOURCE,
            description=desc,
            industry="Artificial Intelligence",
            sub_industry="AI Services & Consulting",
            city=city,
            country=country,
            status="Active",
            business_model="Services / Agency",
            record_type="agency",
            record_id=make_id("ai", name),
            text_blob=build_text_blob(
                name, "artificial intelligence machine learning services "
                      "consulting development", city,
                f"minimum project size {min_proj}" if min_proj else None),
        ))
    return out
