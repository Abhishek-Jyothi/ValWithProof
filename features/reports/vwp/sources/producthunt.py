"""newdata/producthunt_posts.csv - 8,704 product launches WITH USER RECEPTION.

This is the customer-evidence layer, and it is a different KIND of evidence
from everything else in the knowledge base.

Every other source answers "did investors fund this?". Product Hunt answers
"did anyone react to it?" - a 0-5 rating, a review count and a comment count,
per product. That distinction matters because a space can be well funded and
still have no demonstrated user pull, which is exactly the failure mode the
startup-only knowledge base could not see.

Caveats carried into the report:
  * Product Hunt's audience is tech-early-adopter, so consumer and developer
    tools are over-represented and, say, restaurant back-office software is
    under-represented.
  * Ratings are self-selected - people who bother to review a launch skew
    positive. Review COUNT is the more honest engagement signal than the
    rating itself.
"""
from __future__ import annotations
import ast
import pandas as pd
from ..schema import StartupRecord
from ..parsers import parse_year
from ..taxonomy import batch_classify
from .base import clean_text, clean_name, make_id, build_text_blob

SOURCE = "Product Hunt Launches"


def _topics(raw) -> list[str]:
    """The topics column holds a stringified Python list."""
    if raw is None or str(raw).strip() in {"nan", "[]", ""}:
        return []
    try:
        val = ast.literal_eval(str(raw))
        return [str(t).strip() for t in val][:8] if isinstance(val, list) else []
    except (ValueError, SyntaxError):
        return []


def _comment_text(raw, limit: int = 3) -> str:
    """Pull the first few real comment bodies out of the stringified list.

    Comment text is the richest demand signal here - it is users saying what
    they would use the product for, in their own words - so it is embedded
    alongside the tagline rather than discarded.
    """
    if raw is None or str(raw).strip() in {"nan", "[]", ""}:
        return ""
    try:
        val = ast.literal_eval(str(raw))
    except (ValueError, SyntaxError, MemoryError):
        return ""
    if not isinstance(val, list):
        return ""
    out = []
    for item in val[:limit]:
        if isinstance(item, dict):
            txt = clean_text(item.get("text"), 220)
            if txt:
                out.append(txt)
    return " ".join(out)


def load(path) -> list[StartupRecord]:
    df = pd.read_csv(path, low_memory=False)
    df["c_name"] = df["name"].map(clean_name)
    df["c_tag"] = df["tagline"].map(lambda x: clean_text(x, 200))
    df["c_desc"] = df["description"].map(lambda x: clean_text(x, 700))
    df = df[df["c_name"].notna()].reset_index(drop=True)

    topics = df["topics"].map(_topics)
    comments = df["comments"].map(_comment_text)
    blob = (df["c_tag"].fillna("") + " " + df["c_desc"].fillna("") + " "
            + topics.map(lambda t: " ".join(t)) + " " + comments)
    cls = batch_classify(blob.tolist())

    out = []
    for i, r in enumerate(df.itertuples(index=False)):
        name = r.c_name
        tl = topics.iloc[i]
        rating = pd.to_numeric(getattr(r, "rating", None), errors="coerce")
        reviews = pd.to_numeric(getattr(r, "reviewsCount", None), errors="coerce")
        ncomments = pd.to_numeric(getattr(r, "commentsCount", None), errors="coerce")
        year = parse_year(getattr(r, "created_time", None))
        out.append(StartupRecord(
            startup_name=name,
            source=SOURCE,
            description=r.c_desc or r.c_tag,
            industry=cls["industry"][i] or (tl[0] if tl else None),
            sub_industry=cls["sub_industry"][i] or (tl[1] if len(tl) > 1 else None),
            founded_year=year,
            evidence_year=year,
            status="Unknown",         # a launch is not an outcome
            business_model=cls["business_model"][i],
            record_type="product_launch",
            is_tech_product=True,
            demand_rating=None if pd.isna(rating) else float(rating),
            demand_reviews=None if pd.isna(reviews) else int(reviews),
            demand_comments=None if pd.isna(ncomments) else int(ncomments),
            record_id=make_id("ph", name, str(getattr(r, "slug", ""))),
            text_blob=build_text_blob(name, r.c_tag, r.c_desc, ", ".join(tl),
                                      comments.iloc[i]),
        ))
    return out
