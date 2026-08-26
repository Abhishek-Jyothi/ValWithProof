"""Render a ReportModel to PDF with ReportLab Platypus.

Text is kept to WinAnsi-safe characters: ReportLab's built-in fonts have no
glyphs for >=, arrows or Unicode sub/superscripts, and missing glyphs render as
solid black boxes rather than failing loudly.
"""
from __future__ import annotations
import re
from pathlib import Path
from typing import List
from urllib.parse import quote_plus

import pandas as pd
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (BaseDocTemplate, Frame, KeepTogether,
                                PageBreak, PageTemplate, Paragraph, Spacer,
                                Table, TableStyle)

from .report import ReportModel, fmt_money

INK = colors.HexColor("#1A1A1A")
MUTED = colors.HexColor("#6B6B6B")
RULE = colors.HexColor("#D8D8D8")
BAND = colors.HexColor("#F4F4F2")
ACCENT = colors.HexColor("#1F6F5C")
WARN = colors.HexColor("#A8501E")
BAD = colors.HexColor("#8C2F2F")

# ReportLab's base-14 fonts are WinAnsi; anything outside it becomes a black box.
_SAFE = {"≥": ">=", "≤": "<=", "→": "->", "–": "-",
         "—": " - ", "‘": "'", "’": "'", "“": '"',
         "”": '"', "…": "...", " ": " ", "​": ""}


def safe(text) -> str:
    if text is None or (isinstance(text, float) and pd.isna(text)):
        return ""
    s = str(text)
    for bad, good in _SAFE.items():
        s = s.replace(bad, good)
    s = s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    return re.sub(r"[^\x20-\x7E]", "", s)


# Below this many underlying records a ratio or median misleads more than it
# informs. Kept in step with MIN_SAMPLE in frontend/src/components/EvidenceGrid.jsx.
MIN_EVIDENCE_SAMPLE = 3


def _similarity_words(st) -> str:
    """Plain-language reading of the top cosine score.

    "0.41" invites the reader to treat it as a percentage, which it is not.
    Bands follow config.SIM_BANDS: >= high is a direct competitor, >= medium
    is the same market approached from a different angle."""
    v = st.top_similarity
    if v is None:
        return "None found"
    high = st.band_thresholds.get("high", 0.35)
    medium = st.band_thresholds.get("medium", 0.25)
    if v >= high + (1 - high) * 0.35:
        return "Nearly identical"
    if v >= high:
        return "Very similar"
    if v >= medium:
        return "Loosely similar"
    return "Not much like it"


def company_search_url(name) -> str:
    """A web-search link for a comparable company.

    The knowledge base does not store a verified homepage/URL for most
    sources, so a search link (rather than a guessed domain) is the only
    destination that is correct for every row: it always resolves, and it
    never sends the reader to the wrong company's site."""
    q = quote_plus(f"{str(name).strip()} startup")
    return f"https://www.google.com/search?q={q}"


def score_color(v: float):
    return ACCENT if v >= 65 else (WARN if v >= 45 else BAD)


def _styles():
    ss = getSampleStyleSheet()
    s = {
        "title": ParagraphStyle("t", parent=ss["Title"], fontName="Helvetica-Bold",
                                fontSize=25, leading=29, textColor=INK,
                                alignment=TA_LEFT, spaceAfter=2),
        "sub": ParagraphStyle("s", fontName="Helvetica", fontSize=10.5,
                              leading=15, textColor=MUTED, spaceAfter=14),
        "h1": ParagraphStyle("h1", fontName="Helvetica-Bold", fontSize=13.5,
                             leading=17, textColor=INK, spaceBefore=16,
                             spaceAfter=7),
        "h2": ParagraphStyle("h2", fontName="Helvetica-Bold", fontSize=10.5,
                             leading=14, textColor=INK, spaceBefore=10,
                             spaceAfter=4),
        "body": ParagraphStyle("b", fontName="Helvetica", fontSize=9.6,
                               leading=14.2, textColor=INK, spaceAfter=6),
        "small": ParagraphStyle("sm", fontName="Helvetica", fontSize=8.3,
                                leading=11.6, textColor=MUTED, spaceAfter=4),
        "bullet": ParagraphStyle("bu", fontName="Helvetica", fontSize=9.6,
                                 leading=14.2, textColor=INK, leftIndent=11,
                                 bulletIndent=1, spaceAfter=5),
        "idea": ParagraphStyle("i", fontName="Helvetica-Oblique", fontSize=12.5,
                               leading=17.5, textColor=INK),
        "bignum": ParagraphStyle("bn", fontName="Helvetica-Bold", fontSize=54,
                                 leading=56, textColor=INK, alignment=TA_CENTER),
        "band": ParagraphStyle("bd", fontName="Helvetica-Bold", fontSize=12.5,
                               leading=15, alignment=TA_CENTER),
        "cell": ParagraphStyle("c", fontName="Helvetica", fontSize=8.2,
                               leading=10.6, textColor=INK),
        "cellb": ParagraphStyle("cb", fontName="Helvetica-Bold", fontSize=8.2,
                                leading=10.6, textColor=colors.white),
        "cellR": ParagraphStyle("cr", fontName="Helvetica", fontSize=8.2,
                                leading=10.6, textColor=INK,
                                alignment=TA_RIGHT),
    }
    return s


def _table(data, widths, align_right=(), header=True, font_size=8.2):
    t = Table(data, colWidths=widths, repeatRows=1 if header else 0)
    cmds = [
        ("FONTNAME", (0, 0), (-1, -1), "Helvetica"),
        ("FONTSIZE", (0, 0), (-1, -1), font_size),
        ("TEXTCOLOR", (0, 0), (-1, -1), INK),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 4.5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4.5),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("LINEBELOW", (0, 0), (-1, -2), 0.4, RULE),
    ]
    if header:
        cmds += [("BACKGROUND", (0, 0), (-1, 0), INK),
                 ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                 ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                 ("ROWBACKGROUNDS", (0, 1), (-1, -1),
                  [colors.white, colors.HexColor("#FAFAF8")])]
    for c in align_right:
        cmds.append(("ALIGN", (c, 0), (c, -1), "RIGHT"))
    t.setStyle(TableStyle(cmds))
    return t


def _bar(value: float, width: float, color) -> Table:
    """A horizontal progress bar drawn as a two-cell table (no graphics dep)."""
    v = max(0.0, min(100.0, float(value)))
    filled = max(0.6, width * v / 100)
    t = Table([["", ""]], colWidths=[filled, max(0.1, width - filled)],
              rowHeights=[5.4])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, 0), color),
        ("BACKGROUND", (1, 0), (1, 0), colors.HexColor("#E8E8E4")),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
        ("LINEBELOW", (0, 0), (-1, -1), 0, colors.white),
    ]))
    return t


def build_pdf(model: ReportModel, out_path: Path) -> Path:
    out_path = Path(out_path)
    S = _styles()
    st, sc, idea = model.stats, model.score, model.idea

    doc = BaseDocTemplate(
        str(out_path), pagesize=A4,
        leftMargin=19 * mm, rightMargin=19 * mm,
        topMargin=17 * mm, bottomMargin=17 * mm,
        title="ValWithProof Idea Validation Report",
        author="ValWithProof",
        subject=safe(idea.raw_idea)[:120],
    )
    frame = Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height,
                  id="main")
    content_w = doc.width

    def decorate(canvas, _doc):
        canvas.saveState()
        canvas.setFont("Helvetica", 7.4)
        canvas.setFillColor(MUTED)
        canvas.drawString(doc.leftMargin, 10 * mm,
                          "ValWithProof - evidence-backed idea validation")
        canvas.drawRightString(A4[0] - doc.rightMargin, 10 * mm,
                               f"Page {canvas.getPageNumber()}")
        canvas.setStrokeColor(RULE)
        canvas.setLineWidth(0.4)
        canvas.line(doc.leftMargin, 13 * mm, A4[0] - doc.rightMargin, 13 * mm)
        canvas.restoreState()

    doc.addPageTemplates([PageTemplate(id="all", frames=[frame],
                                       onPage=decorate)])
    F: List = []

    def bullets(items, style="bullet"):
        for it in items:
            F.append(Paragraph(safe(it), S[style], bulletText="-"))

    # ================================================== 1. cover
    F.append(Paragraph("Idea Validation Report", S["title"]))
    F.append(Paragraph(
        f"Generated {model.generated_on} &nbsp;|&nbsp; evidence base: "
        f"{st.corpus_size:,} startup records &nbsp;|&nbsp; matching: "
        f"{safe(model.index_meta.get('model_name', 'n/a'))}", S["sub"]))

    F.append(Paragraph("The idea", S["h2"]))
    idea_box = Table([[Paragraph(safe(idea.raw_idea), S["idea"])]],
                     colWidths=[content_w])
    idea_box.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), BAND),
        ("LEFTPADDING", (0, 0), (-1, -1), 11),
        ("RIGHTPADDING", (0, 0), (-1, -1), 11),
        ("TOPPADDING", (0, 0), (-1, -1), 10),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
        ("LINEBEFORE", (0, 0), (0, -1), 2.6, ACCENT),
    ]))
    F.append(idea_box)
    F.append(Spacer(1, 15))

    if getattr(sc, "idea_too_vague", False):
        warn = Table([[Paragraph(
            "<b>This idea could not be parsed clearly enough to validate.</b> "
            "The comparables were matched on the words supplied rather than on "
            "an understood concept. Treat the score as unreliable and re-run "
            "with the customer, the problem and the delivery mechanism stated.",
            ParagraphStyle("w", parent=S["body"], textColor=BAD))]],
            colWidths=[content_w])
        warn.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#FBEDED")),
            ("LINEBEFORE", (0, 0), (0, -1), 2.6, BAD),
            ("LEFTPADDING", (0, 0), (-1, -1), 11),
            ("TOPPADDING", (0, 0), (-1, -1), 9),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 9),
        ]))
        F.append(warn)
        F.append(Spacer(1, 13))

    # score panel
    col = score_color(sc.total)
    left = [
        Paragraph(f'<font color="{col.hexval()}">{sc.total:.0f}</font>',
                  S["bignum"]),
        Paragraph("out of 100", ParagraphStyle(
            "x", parent=S["small"], alignment=TA_CENTER)),
    ]
    right = [
        Paragraph(f'<font color="{col.hexval()}">{safe(sc.band)}</font>',
                  ParagraphStyle("y", parent=S["band"], alignment=TA_LEFT)),
        Spacer(1, 5),
        Paragraph(f"<b>Recommendation:</b> {safe(sc.recommendation)}", S["body"]),
        Paragraph(
            f"Evidence confidence {sc.confidence*100:.0f}% - how well the "
            f"underlying data supports this score. Extraction confidence "
            f"{idea.confidence*100:.0f}% - how clearly the idea itself was "
            f"understood.", S["small"]),
    ]
    panel = Table([[left, right]], colWidths=[content_w * 0.26, content_w * 0.74])
    panel.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("BACKGROUND", (0, 0), (-1, -1), colors.white),
        ("BOX", (0, 0), (-1, -1), 0.6, RULE),
        ("LINEAFTER", (0, 0), (0, -1), 0.6, RULE),
        ("TOPPADDING", (0, 0), (-1, -1), 13),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 13),
        ("LEFTPADDING", (0, 0), (-1, -1), 13),
        ("RIGHTPADDING", (0, 0), (-1, -1), 13),
    ]))
    F.append(panel)
    F.append(Spacer(1, 16))

    # NOTE: "Evidence at a glance" and "Demand evidence" are rendered further
    # down, immediately after the comparables table. The summary reads better
    # once the reader has seen the companies it summarises - a headline count
    # of "46 similar companies" means little until you have looked at who they
    # actually are and judged whether retrieval found your market.

    # ================================================== 2. understanding
    F.append(Paragraph("How the idea was interpreted", S["h1"]))
    F.append(Paragraph(
        "Extracted by keyword and taxonomy rules, so every label traces to a "
        "term in the idea. Check these: everything downstream depends on them.",
        S["body"]))
    # Unresolved attributes drop their row entirely rather than printing
    # "not determined". This matches the web report, and an absent row is the
    # cleaner signal: a column of placeholders implies every field is equally
    # load-bearing and that the extractor failed at all of them, when in fact
    # several are just colour and the idea simply never mentioned them.
    candidate_rows = [
        ["Primary industry", idea.industry],
        ["Sub-industry", idea.sub_industry],
        ["Other candidates", ", ".join(idea.industry_candidates[1:4])],
        ["Technology", ", ".join(idea.technology)],
        ["Customer", idea.customer],
        ["Other segments", ", ".join(idea.customer_segments[1:])],
        ["Business model", idea.business_model],
        ["Problem", idea.problem],
        ["Keywords", ", ".join(idea.keywords[:8])],
    ]
    rows = [["Attribute", "Value"]]
    rows += [[label, value] for label, value in candidate_rows
             if value not in (None, "", "nan")]
    data = [[Paragraph(f'<font color="white"><b>{c}</b></font>', S["cell"])
             for c in rows[0]]]
    for r in rows[1:]:
        data.append([Paragraph(safe(r[0]), S["cell"]),
                     Paragraph(safe(r[1]), S["cell"])])
    F.append(_table(data, [content_w * 0.26, content_w * 0.74]))
    if idea.notes:
        F.append(Spacer(1, 6))
        bullets(idea.notes, "small")

    # ---- score breakdown
    F.append(Paragraph("Score breakdown", S["h1"]))
    F.append(Paragraph(
        "A transparent weighted formula, not a trained model. Weakly evidenced "
        "components are pulled toward the neutral midpoint rather than scored "
        "zero, so missing data never reads as bad news.", S["body"]))
    # Column widths sum to 1.0; the bar is 12pt narrower than its column so
    # the 6pt cell padding on each side keeps it clear of the next column.
    cols = [content_w * w for w in (0.34, 0.09, 0.21, 0.12, 0.12, 0.12)]
    bw = cols[2] - 12
    data = [[Paragraph(f'<font color="white"><b>{c}</b></font>', S["cell"])
             for c in ["Component", "Score", "", "Weight", "Points", "Conf."]]]
    for c in sc.components:
        data.append([
            Paragraph(f"<b>{safe(c.label)}</b>", S["cell"]),
            Paragraph(f"{c.score:.0f}", S["cellR"]),
            _bar(c.score, bw, score_color(c.score)),
            Paragraph(f"{c.weight*100:.0f}%", S["cellR"]),
            Paragraph(f"<b>{c.contribution:.1f}</b>", S["cellR"]),
            Paragraph(f"{c.confidence*100:.0f}%", S["cellR"]),
        ])
    data.append([Paragraph("<b>Validation score</b>", S["cell"]), "", "", "",
                 Paragraph(f"<b>{sc.total:.1f}</b>", S["cellR"]),
                 Paragraph(f"<b>{sc.confidence*100:.0f}%</b>", S["cellR"])])
    t = _table(data, cols, align_right=(1, 3, 4, 5))
    t.setStyle(TableStyle([("BACKGROUND", (0, len(data) - 1), (-1, -1), BAND),
                           ("LINEABOVE", (0, len(data) - 1), (-1, -1), 0.9, INK)]))
    F.append(t)

    why = [Paragraph("Why each component scored as it did", S["h2"])]
    for c in sc.components:
        why.append(Paragraph(
            f"<b>{safe(c.label)} - {c.score:.0f}/100.</b> {safe(c.rationale)}",
            S["body"]))
    # The rationale block is the most break-prone part of the document: six
    # variable-length paragraphs after a table. Split it deliberately rather
    # than letting a single line orphan onto its own page.
    F.append(KeepTogether(why[:4]))
    F.append(KeepTogether(why[4:]))

    # ================================================== 3. comparables
    F.append(Paragraph("Closest comparable companies", S["h1"]))
    F.append(Paragraph(
        f"The {min(18, len(model.comparables))} nearest matches by embedding "
        f"similarity. This is the evidence the numbers are drawn from - read it "
        f"and judge whether the retrieval actually found your market.",
        S["body"]))

    head = ["#", "Company", "Match", "Industry", "Country", "Status", "Funding"]
    data = [[Paragraph(f'<font color="white"><b>{h}</b></font>', S["cell"])
             for h in head]]
    for i, r in enumerate(model.comparables.head(18).itertuples(), 1):
        fund = getattr(r, "funding", None)
        val = getattr(r, "valuation", None)
        money = fmt_money(fund) if pd.notna(fund) else (
            f"{fmt_money(val)} val." if pd.notna(val) else "-")
        prod = getattr(r, "is_tech_product", True)
        label = safe(r.startup_name)
        if pd.notna(r.startup_name) and label:
            url = company_search_url(r.startup_name)
            name = f'<a href="{url}" color="#1F6F5C"><u>{label}</u></a>'
        else:
            name = label
        if str(prod).lower() == "false":
            name += ' <font size="6" color="#8C2F2F">[local]</font>'
        data.append([
            Paragraph(str(i), S["cell"]),
            Paragraph(name, S["cell"]),
            Paragraph(f"<b>{r.similarity:.2f}</b>", S["cellR"]),
            Paragraph(safe(getattr(r, "industry", ""))[:30], S["cell"]),
            Paragraph(safe(getattr(r, "country", ""))[:16], S["cell"]),
            Paragraph(safe(getattr(r, "status", ""))[:10], S["cell"]),
            Paragraph(money, S["cellR"]),
        ])
    F.append(KeepTogether(_table(
        data, [content_w * 0.045, content_w * 0.235, content_w * 0.085,
               content_w * 0.235, content_w * 0.145, content_w * 0.115,
               content_w * 0.14], align_right=(2, 6))))
    F.append(Spacer(1, 5))
    F.append(Paragraph(
        'Company names link to a web search (the knowledge base does not store '
        'a verified homepage for every source, so a search link is the one '
        'destination that is always correct). Rows marked [local] read as '
        'local businesses rather than product companies and are excluded from '
        'competitive counts. "Match" is cosine similarity between embeddings, '
        'where 1.00 is identical text.',
        S["small"]))

    # ---- competition
    F.append(Paragraph("Competitive density", S["h1"]))
    rows = [["Band", "Threshold", "Companies", "Reading"]]
    hi = st.band_thresholds.get("high", 0)
    md = st.band_thresholds.get("medium", 0)
    rows += [
        ["Direct", f"cosine >= {hi:.2f}", f"{st.corpus_direct:,}",
         "solving a closely related problem"],
        ["Adjacent", f"{md:.2f} - {hi:.2f}", f"{max(0, st.corpus_comparables - st.corpus_direct):,}",
         "same market, different angle"],
        ["Total comparable", f"cosine >= {md:.2f}", f"{st.corpus_comparables:,}",
         f"of {st.corpus_size:,} records searched"],
    ]
    data = [[Paragraph(f'<font color="white"><b>{c}</b></font>', S["cell"])
             for c in rows[0]]]
    for r in rows[1:]:
        data.append([Paragraph(f"<b>{safe(r[0])}</b>", S["cell"]),
                     Paragraph(safe(r[1]), S["cell"]),
                     Paragraph(safe(r[2]), S["cellR"]),
                     Paragraph(safe(r[3]), S["cell"])])
    F.append(_table(data, [content_w * 0.17, content_w * 0.20,
                           content_w * 0.15, content_w * 0.48],
                    align_right=(2,)))
    F.append(Spacer(1, 4))

    # ---- headline evidence
    #
    # Placed AFTER the comparables table on purpose: a headline count of
    # "46 similar companies" means little until the reader has seen who those
    # companies actually are and judged whether retrieval found their market.
    #
    # Written for a reader who has never heard of cosine similarity. The
    # underlying numbers are unchanged; only the labels and the "what this
    # means" column are in plain English, and rows resting on too few records
    # to support a ratio are dropped rather than printed as a falsely precise
    # figure (MIN_EVIDENCE_SAMPLE). This mirrors the web Evidence panel so the
    # PDF and the UI never disagree.
    F.append(Paragraph("Evidence at a glance", S["h1"]))
    rows = [["What we measured", "Result", "What this means"]]
    rows += [
        ["Similar companies exist", f"{st.corpus_comparables:,}",
         f"found by searching all {st.corpus_size:,} companies in the database"],
        ["Are close competitors", f"{st.corpus_direct:,}",
         ("nobody is doing almost exactly this - which can mean an opening, "
          "or that the market never formed" if st.corpus_direct == 0 else
          "close enough that they solve the same problem you do")],
        ["The nearest company is", _similarity_words(st),
         f"the single closest match found "
         f"(similarity {st.top_similarity:.2f} out of 1.00)"],
    ]
    if st.demand_products >= MIN_EVIDENCE_SAMPLE:
        rows.append(
            ["Got good user reviews",
             f"{st.demand_well_received} of {st.demand_products}",
             "similar products that launched publicly and were rated 4+ stars "
             "by real users"])
    rows.append(
        ["Have raised money", f"{st.funded_count:,}",
         f"out of {st.funding_pool_size} similar companies checked - proof "
         f"investors back this space"])
    if st.disclosed_amount_count >= MIN_EVIDENCE_SAMPLE:
        rows.append(
            ["Typical amount raised", fmt_money(st.median_funding),
             f"the middle figure among the {st.disclosed_amount_count} "
             f"companies that said how much they raised"])
    if st.valuation_known >= MIN_EVIDENCE_SAMPLE:
        rows.append(
            ["Reached $1B+ in value", f"{st.unicorn_count:,}",
             f"out of the {st.valuation_known} whose value is known - shows "
             f"how big this can get"])
    if st.known_status >= MIN_EVIDENCE_SAMPLE:
        rows.append(
            ["How things ended",
             f"{st.success_count} sold, {st.dead_count} closed",
             f"for the {st.known_status} companies with a known outcome; the "
             f"rest are still running or unrecorded"])
    if st.country_known >= MIN_EVIDENCE_SAMPLE and st.dominant_country:
        rows.append(
            ["Most are based in", safe(st.dominant_country),
             f"{st.dominant_country_count} of the {st.country_known} that "
             f"list a location - other regions may be less contested"])
    data = [[Paragraph(f'<font color="white"><b>{c}</b></font>', S["cell"])
             for c in rows[0]]]
    for r in rows[1:]:
        data.append([Paragraph(safe(r[0]), S["cell"]),
                     Paragraph(f"<b>{safe(r[1])}</b>", S["cell"]),
                     Paragraph(safe(r[2]), S["cell"])])  # basis text, left
    F.append(_table(data, [content_w * 0.28, content_w * 0.19, content_w * 0.53],
                    align_right=()))
    F.append(Spacer(1, 8))
    F.append(Paragraph(
        "Every figure above is straight arithmetic on the companies retrieved "
        "from the database - nothing in this report is written or guessed by "
        "AI. Figures resting on too few companies to be meaningful are left "
        "out rather than shown as a falsely precise ratio; see Limitations at "
        "the end for what this evidence cannot tell you.",
        S["small"]))

    # ---- demand evidence (the second layer)
    demand_rows = [["Signal", "Value", "Reading"]]
    if st.demand_products:
        demand_rows += [
            ["Comparable launches", f"{st.demand_products:,}",
             "Product Hunt launches among the retrieved pool"],
            ["Well received", f"{st.demand_well_received:,}",
             "rating 4.0+ on 10+ reviews - both required"],
            ["Mean rating", f"{st.demand_mean_rating or 0:.2f} / 5",
             "self-selected, so skews positive"],
            ["Total reviews", f"{st.demand_total_reviews:,}",
             "the more honest engagement signal than rating"],
            ["Total comments", f"{st.demand_total_comments:,}",
             "discussion volume across comparable launches"],
        ]
    else:
        demand_rows += [["Comparable launches", "0",
                         "no user-reception data for this idea - see limitations"]]
    data = [[Paragraph(f'<font color="white"><b>{c}</b></font>', S["cell"])
             for c in demand_rows[0]]]
    for rrow in demand_rows[1:]:
        data.append([Paragraph(safe(rrow[0]), S["cell"]),
                     Paragraph(f"<b>{safe(rrow[1])}</b>", S["cellR"]),
                     Paragraph(safe(rrow[2]), S["cell"])])
    F.append(KeepTogether([
        Paragraph("Demand evidence (user reception)", S["h1"]),
        Paragraph(
            "Every other section measures what investors did. This measures "
            "whether users reacted to comparable products - the layer a "
            "startup-only knowledge base cannot see.", S["body"]),
        _table(data, [content_w * 0.24, content_w * 0.17, content_w * 0.59]),
    ]))

    if st.top_industries:
        rows = [["Industry", "Count"]] + [[k, str(v)] for k, v in
                                          list(st.top_industries.items())[:6]]
        data = [[Paragraph(f'<font color="white"><b>{c}</b></font>', S["cell"])
                 for c in rows[0]]]
        for r in rows[1:]:
            data.append([Paragraph(safe(r[0]), S["cell"]),
                         Paragraph(safe(r[1]), S["cellR"])])
        F.append(KeepTogether([
            Paragraph("Where comparables sit", S["h2"]),
            _table(data, [content_w * 0.6, content_w * 0.4], align_right=(1,)),
        ]))

    # Formation activity: the raw year counts behind the growth component.
    if st.year_histogram:
        years = sorted(st.year_histogram.items())[-10:]
        hdr = [Paragraph(f'<font color="white"><b>{h}</b></font>', S["cell"])
               for h in ["Year"] + [str(y) for y, _ in years]]
        cnt = [Paragraph("<b>Companies</b>", S["cell"])] + [
            Paragraph(str(c), S["cellR"]) for _, c in years]
        label_w = content_w * 0.16
        w = (content_w - label_w) / len(years)
        F.append(KeepTogether([
            Paragraph("Formation activity among dated comparables", S["h2"]),
            _table([hdr, cnt], [label_w] + [w] * len(years), font_size=7.6),
            Paragraph(
                f"Only {st.years_known} of the {st.total_retrieved} closest "
                f"comparables carry a usable year, so this is a weak trend "
                f"signal (read: {safe(st.activity_trend or 'indeterminate')}).",
                S["small"]),
        ]))

    if st.top_investors:
        F.append(Paragraph("Investors active among comparables", S["h2"]))
        F.append(Paragraph(safe(", ".join(
            f"{k} ({v})" for k, v in st.top_investors.items())), S["body"]))

    # ============================================ 3b. customer personas
    #
    # Placed AFTER the evidence sections and clearly marked as derived. The
    # ordering is the point: a reader reaches the personas having already seen
    # what is measured, so the shift from evidence to hypothesis is visible
    # rather than buried in a footnote.
    if model.personas:
        F.append(PageBreak())
        F.append(Paragraph("Customer personas", S["h1"]))
        F.append(Paragraph(
            "Built from the customer segment this idea's own wording matched, "
            "using fixed templates - so every line traces to that segment. "
            "These are hypotheses to test, NOT research: the knowledge base "
            "records companies, not their buyers. Five interviews with real "
            "people in the primary segment will tell you more than this page, "
            "and may well contradict it.", S["body"]))

        for p in model.personas:
            tag = "PRIMARY" if p.is_primary else "SECONDARY"
            head = Paragraph(
                f'<font color="#FFFFFF" size="7"><b> {tag} </b></font>  '
                f'<b>{safe(p.title)}</b>',
                ParagraphStyle("ph", parent=S["body"], fontSize=10.6,
                               leading=14, spaceAfter=2))
            head_tbl = Table([[head]], colWidths=[content_w])
            head_tbl.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, -1),
                 ACCENT if p.is_primary else MUTED),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]))

            rows = [
                ["Segment", safe(p.segment)],
                ["Situation", safe(p.context)],
                ["What they want", "<br/>".join(
                    f"- {safe(x)}" for x in p.goals)],
                ["What hurts today", "<br/>".join(
                    f"- {safe(x)}" for x in p.pains)],
                ["What starts the search", safe(p.trigger)],
                ["Why they say no", safe(p.objection)],
                ["How a purchase happens", safe(p.buying_role)],
            ]
            data = [[Paragraph(f"<b>{r[0]}</b>", S["cell"]),
                     Paragraph(r[1], S["cell"])] for r in rows]
            F.append(KeepTogether([
                Spacer(1, 9),
                head_tbl,
                _table(data, [content_w * 0.26, content_w * 0.74],
                       header=False),
            ]))

        if model.buyer_user_note:
            note = Table([[Paragraph(
                f"<b>The buyer and the user are not the same person.</b> "
                f"{safe(model.buyer_user_note)}", S["body"])]],
                colWidths=[content_w])
            note.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, -1), BAND),
                ("LINEBEFORE", (0, 0), (0, -1), 2.6, WARN),
                ("LEFTPADDING", (0, 0), (-1, -1), 11),
                ("TOPPADDING", (0, 0), (-1, -1), 9),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 9),
            ]))
            F.append(Spacer(1, 11))
            F.append(note)

    # ============================================ 3c. pricing analysis
    pr = model.pricing
    if pr is not None and pr.available:
        # Heading, intro and the ladder are bound into one flowable: a price
        # table that lands on the page after its own heading reads as though
        # it belongs to whatever section preceded it.
        price_head = [
            Paragraph("Recommended plans for your product", S["h1"]),
            Paragraph(
                f"A starting price ladder, built by splitting the "
                f"{safe(pr.typical_pricing)} benchmark band across the plan "
                f"tiers products in this category typically ship. The figures "
                f"come from a curated benchmark of ten software categories - "
                f"NOT from the knowledge base, and not from the comparable "
                f"companies above. Use them to check a price is in the right "
                f"order of magnitude; they are not evidence about what your "
                f"customers will pay.", S["body"]),
        ]

        # One column per tier, so the ladder reads left to right the way a
        # published price page does rather than as rows in a table.
        tiers = pr.tiers or []
        if tiers:
            name_row, price_row, note_row = [], [], []
            for t in tiers:
                name_row.append(Paragraph(
                    f'<font color="white"><b>{safe(t.name)}</b></font>',
                    S["cell"]))
                price_row.append(Paragraph(
                    f'<b><font size="15">{safe(t.price_label)}</font></b>'
                    + ("" if t.is_free else
                       f'<font size="7" color="#6B6B6B"> /{safe(t.unit)}</font>'),
                    ParagraphStyle("pt", parent=S["cell"], leading=19)))
                note_row.append(Paragraph(
                    f'<font size="7" color="#6B6B6B">{safe(t.note)}</font>',
                    S["cell"]))
            w = content_w / len(tiers)
            plan_tbl = Table([name_row, price_row, note_row],
                             colWidths=[w] * len(tiers))
            plan_tbl.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), INK),
                ("BACKGROUND", (0, 1), (-1, -1), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.6, RULE),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ]))
            F.append(KeepTogether(price_head + [
                plan_tbl,
                Spacer(1, 5),
                Paragraph(
                    "Tiers step up multiplicatively, the shape real price "
                    "pages use. The cheapest paid tier and the most expensive "
                    "one are the benchmark band exactly; the tiers between "
                    "them are interpolated and rounded to publishable "
                    "numbers.", S["small"]),
            ]))
        else:
            F.extend(price_head)

        F.append(Spacer(1, 9))
        prows = [["What", "Recommendation", "Why"]]
        prows.append(["Benchmark band", safe(pr.typical_pricing),
                      safe(pr.rationale)])
        prows.append(["Benchmark used", safe(pr.benchmark_industry or "-"),
                      f"matched on {safe(pr.matched_on)}" +
                      (f"; {safe(pr.source_industry)} has no row of its own, "
                       f"so this is an approximation"
                       if pr.is_approximate else "")])
        data = [[Paragraph(f'<font color="white"><b>{c}</b></font>', S["cell"])
                 for c in prows[0]]]
        for r in prows[1:]:
            data.append([Paragraph(safe(r[0]), S["cell"]),
                         Paragraph(f"<b>{safe(r[1])}</b>", S["cell"]),
                         Paragraph(safe(r[2]), S["cell"])])
        F.append(_table(data, [content_w * 0.24, content_w * 0.26,
                               content_w * 0.50]))

        for c in pr.cautions:
            F.append(Spacer(1, 6))
            F.append(Paragraph(f"Note: {safe(c)}", S["small"]))

    # ================================================== 4. judgement
    F.append(Paragraph("Opportunity", S["h1"]))
    bullets(model.opportunity)
    F.append(Paragraph("Risks", S["h1"]))
    bullets(model.risks)
    F.append(Paragraph("Recommended next steps", S["h1"]))
    bullets(model.next_steps)

    rec = Table([[Paragraph(
        f'<b>Recommendation: {safe(sc.recommendation)}</b><br/>'
        f'Validation score {sc.total:.0f}/100 ({safe(sc.band)}), with '
        f'{sc.confidence*100:.0f}% evidence confidence.',
        ParagraphStyle("r", parent=S["body"], fontSize=10.4, leading=15))]],
        colWidths=[content_w])
    rec.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), BAND),
        ("LINEBEFORE", (0, 0), (0, -1), 2.6, score_color(sc.total)),
        ("LEFTPADDING", (0, 0), (-1, -1), 11),
        ("TOPPADDING", (0, 0), (-1, -1), 10),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
    ]))
    F.append(Spacer(1, 6))
    F.append(rec)

    # ================================================== 5. method
    F.append(Paragraph("Limitations of this evidence", S["h1"]))
    F.append(Paragraph(
        "Read this section before acting on the score.", S["body"]))
    bullets(model.limitations)

    method_rows = [["Stage", "Detail"]]
    rows = method_rows
    rows += [
        ["Knowledge base", f"{st.corpus_size:,} deduplicated company records "
                           f"normalized to one schema"],
        ["Sources", ", ".join(list(st.sources_used)[:4]) or "n/a"],
        ["Idea analysis", "keyword and taxonomy rules (deterministic)"],
        ["Embeddings", safe(model.index_meta.get("model_name", "n/a"))],
        ["Search", safe(model.index_meta.get("search", "n/a"))],
        ["Statistics", "computed from retrieved records only"],
        ["Scoring", "transparent weighted formula, weights in config.py"],
    ]
    data = [[Paragraph(f'<font color="white"><b>{c}</b></font>', S["cell"])
             for c in rows[0]]]
    for r in rows[1:]:
        data.append([Paragraph(safe(r[0]), S["cell"]),
                     Paragraph(safe(r[1]), S["cell"])])
    F.append(KeepTogether([
        Paragraph("Method and provenance", S["h1"]),
        _table(data, [content_w * 0.26, content_w * 0.74]),
    ]))

    doc.build(F)
    return out_path
