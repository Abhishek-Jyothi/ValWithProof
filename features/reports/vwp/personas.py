"""Customer personas derived from the extracted idea profile.

Rules, not generation. Each persona is assembled from the customer segment the
analyzer already resolved, adjusted by the idea's industry and business model.
That constraint is the same one the rest of the pipeline runs under: a founder
should be able to point at any line here and trace it to the segment keyword
that produced it, rather than reading a plausible paragraph an LLM wrote about
a customer nobody verified exists.

The honest limit of this approach, stated in the report as well: these are
hypotheses shaped by which segment the text matched, not research. The
knowledge base records companies, not their buyers, so nothing here is
measured. They are a starting point for customer interviews - the fastest way
to falsify them is to talk to five people who fit one.
"""
from __future__ import annotations
from dataclasses import dataclass, field, asdict
from typing import Dict, List, Optional


@dataclass
class Persona:
    segment: str                       # the resolved customer segment
    title: str                         # who this person is, concretely
    context: str = ""                  # their situation
    goals: List[str] = field(default_factory=list)
    pains: List[str] = field(default_factory=list)
    trigger: str = ""                  # what makes them go looking
    objection: str = ""                # why they say no
    buying_role: str = ""              # how a purchase actually happens
    is_primary: bool = False

    def to_dict(self) -> dict:
        return asdict(self)


# One template per customer segment in taxonomy.CUSTOMER_RULES. Written in the
# second person's own terms - what they are trying to do, not what the product
# does for them - so a founder can read it and recognise (or reject) someone
# they have actually met.
_TEMPLATES: Dict[str, dict] = {
    "Consumers": {
        "title": "An individual buying for themselves",
        "context": "Pays out of their own pocket, decides alone, and can "
                   "abandon the product the moment it stops feeling worth it.",
        "goals": ["Get a visible result quickly, without a setup process",
                  "Spend less time or money than their current workaround",
                  "Avoid feeling incompetent while learning something new"],
        "pains": ["Existing options are built for organisations, not people",
                  "Free alternatives are good enough to make paying feel optional",
                  "No budget line - the cost competes with everyday spending"],
        "trigger": "A moment of visible failure or frustration with the "
                   "current way of doing it.",
        "objection": "\"I can probably do this myself, or find a free tool.\"",
        "buying_role": "Decides and pays alone; churns silently.",
    },
    "Schools & Educators": {
        "title": "A teacher, lecturer or academic administrator",
        "context": "Works inside an institution with a fixed annual budget, a "
                   "procurement process and a calendar that only opens a "
                   "purchasing window once or twice a year.",
        "goals": ["Improve outcomes for students without adding to workload",
                  "Satisfy an administrator who must justify the spend",
                  "Adopt something colleagues will actually use"],
        "pains": ["Tools are bought centrally and imposed, so adoption fails",
                  "Data-protection and safeguarding review blocks new software",
                  "No time to evaluate anything mid-term"],
        "trigger": "Budget planning for the coming academic year, or a "
                   "mandate to show measurable outcomes.",
        "objection": "\"We already pay for a platform that claims to do this.\"",
        "buying_role": "Champions internally; a head of department or "
                       "procurement signs. Expect a long, calendar-bound cycle.",
    },
    "Small & Medium Businesses": {
        "title": "An owner or operator of a small business",
        "context": "Runs the business and the tooling decision at once. No IT "
                   "function, no procurement, and no patience for a rollout.",
        "goals": ["Save hours a week they are currently working themselves",
                  "See the money impact within the first month",
                  "Avoid hiring for a problem software could solve"],
        "pains": ["Enterprise tools are priced and scoped far beyond them",
                  "Every hour spent evaluating software is an hour not trading",
                  "Been burned by a tool that needed more setup than promised"],
        "trigger": "A costly mistake, or growth that breaks the spreadsheet "
                   "they have been running on.",
        "objection": "\"I don't have time to set this up or train anyone.\"",
        "buying_role": "Sole decision-maker. Fast yes, fast no, price-sensitive.",
    },
    "Enterprises": {
        "title": "A department head or programme owner in a large company",
        "context": "Has real budget but spends it through procurement, "
                   "security review and legal. Personally measured on the "
                   "outcome the purchase is meant to deliver.",
        "goals": ["Hit a departmental target they are accountable for",
                  "Deploy without disrupting existing systems",
                  "Show the business case that justified the spend"],
        "pains": ["Security, compliance and integration review stall projects",
                  "Existing vendor relationships are the default answer",
                  "A failed rollout is a personal career risk"],
        "trigger": "A board-level initiative or an audit finding that makes "
                   "the status quo untenable.",
        "objection": "\"How does this integrate, and who else our size uses it?\"",
        "buying_role": "One of several stakeholders. Expect security review, "
                       "a pilot, and a 6-12 month cycle.",
    },
    "Developers": {
        "title": "A software engineer or technical lead",
        "context": "Evaluates by trying it, not by reading the site. Deeply "
                   "sceptical of marketing and of lock-in.",
        "goals": ["Ship faster without adding operational burden",
                  "Avoid maintaining something they could buy",
                  "Keep control of their data and their exit path"],
        "pains": ["Poor documentation makes evaluation expensive",
                  "Another dependency is another thing that can break",
                  "Pricing that punishes success as usage scales"],
        "trigger": "Hitting a limit in what they built themselves.",
        "objection": "\"We could build this in a sprint.\"",
        "buying_role": "Adopts bottom-up on a free tier; someone else pays "
                       "once it is load-bearing.",
    },
    "Recruiters & Hiring Teams": {
        "title": "An in-house recruiter or talent acquisition lead",
        "context": "Judged on time-to-hire and requisitions closed. Lives in "
                   "the ATS and resents anything that sits outside it.",
        "goals": ["Close open roles faster with less manual screening",
                  "Spend their time on candidates worth talking to",
                  "Show the hiring manager a shortlist that holds up"],
        "pains": ["Volume of unqualified applicants per role",
                  "Screening quality varies by whoever did it that day",
                  "Bias and compliance exposure in any automated decision"],
        "trigger": "A hiring surge, or a role that has stayed open too long.",
        "objection": "\"Will this screen out good people, and can we defend "
                     "the decision if challenged?\"",
        "buying_role": "Recommends; HR leadership and legal approve. "
                       "Integration with the existing ATS is usually decisive.",
    },
    "Marketing & Sales Teams": {
        "title": "A marketing or sales operations lead",
        "context": "Measured on pipeline and revenue, on a quarterly clock. "
                   "Already runs a crowded stack and feels the overlap.",
        "goals": ["Generate more qualified pipeline from the same headcount",
                  "Prove attribution for what they already spend",
                  "Reduce the manual work between existing tools"],
        "pains": ["Too many overlapping tools nobody fully uses",
                  "Data is scattered, so reporting is guesswork",
                  "Results are demanded within the quarter"],
        "trigger": "Missing a number, or a new leader auditing the stack.",
        "objection": "\"Doesn't our CRM already do some of this?\"",
        "buying_role": "Often buys within their own budget for smaller tools; "
                       "CRM integration is the gate.",
    },
    "Healthcare Providers": {
        "title": "A clinician or practice administrator",
        "context": "Operates under regulation where a mistake carries patient "
                   "and legal consequence. Time is scheduled to the minute.",
        "goals": ["Give more time to patients and less to documentation",
                  "Stay compliant without extra effort",
                  "Avoid adding steps to a clinical workflow"],
        "pains": ["Administrative burden crowds out clinical work",
                  "Systems do not talk to each other",
                  "Any patient-data tool triggers a long compliance review"],
        "trigger": "A regulatory change, an audit, or unmanageable admin load.",
        "objection": "\"Is this compliant, and who is liable if it is wrong?\"",
        "buying_role": "Clinical champion plus compliance and IT sign-off. "
                       "Slow, evidence-driven, reference-dependent.",
    },
    "Restaurants & Food Service": {
        "title": "An independent restaurant owner or general manager",
        "context": "Thin margins, high staff turnover, and a working day that "
                   "leaves no quiet hour for software.",
        "goals": ["Cut waste and cost without hurting service",
                  "Get staff using it with almost no training",
                  "See the payback in weeks, not quarters"],
        "pains": ["Margins leave nothing for tools that might not work",
                  "Staff turnover means retraining constantly",
                  "Existing POS and supplier systems do not integrate"],
        "trigger": "A bad month, a supplier price rise, or visible waste.",
        "objection": "\"My staff won't use it and I can't afford the mistake.\"",
        "buying_role": "Owner decides. Needs proof of payback and near-zero "
                       "onboarding effort.",
    },
    "Retailers": {
        "title": "A store owner or retail operations manager",
        "context": "Balances stock, staff and margin across one or more "
                   "locations, usually on systems bought years ago.",
        "goals": ["Hold the right stock without tying up cash",
                  "Understand what actually sells, by location",
                  "Keep staff productive across shifts"],
        "pains": ["Overstock and stockouts both cost real money",
                  "Legacy POS resists integration",
                  "Seasonality makes planning guesswork"],
        "trigger": "A season that went badly wrong on stock.",
        "objection": "\"Will this work with the POS we already have?\"",
        "buying_role": "Owner or ops manager decides; POS compatibility gates it.",
    },
    "Financial Institutions": {
        "title": "A risk, operations or product lead at a financial firm",
        "context": "Regulated, audited, and structurally cautious. Vendor "
                   "risk assessment is a formal process with a long queue.",
        "goals": ["Reduce risk or loss in a measurable way",
                  "Satisfy regulators and internal audit",
                  "Modernise without endangering core systems"],
        "pains": ["Vendor risk review takes months",
                  "Legacy core systems constrain everything",
                  "Any model-driven decision must be explainable"],
        "trigger": "A regulatory deadline, audit finding or loss event.",
        "objection": "\"Can you evidence this to our regulator?\"",
        "buying_role": "Committee decision with risk, compliance and security. "
                       "Long cycle; expect a proof of concept first.",
    },
    "Manufacturers & Logistics Operators": {
        "title": "A plant, warehouse or fleet operations manager",
        "context": "Runs physical operations on tight schedules where "
                   "downtime is the expensive failure.",
        "goals": ["Cut downtime, delay or waste in the physical process",
                  "Get visibility across a process that is currently opaque",
                  "Deploy without halting operations"],
        "pains": ["Existing systems are old and barely documented",
                  "Data lives on paper or in one person's head",
                  "Any change risks stopping the line"],
        "trigger": "A costly outage, delay or compliance failure.",
        "objection": "\"We can't stop operations to install something.\"",
        "buying_role": "Ops leadership with finance sign-off. Pilots on one "
                       "site or line before any wider rollout.",
    },
    "Legal & Compliance Teams": {
        "title": "An in-house counsel or compliance officer",
        "context": "Paid to find what could go wrong, and personally exposed "
                   "if it does. Conservative by professional obligation.",
        "goals": ["Cut review time without cutting accuracy",
                  "Keep an auditable record of every decision",
                  "Reduce the firm's exposure"],
        "pains": ["Manual review does not scale with the business",
                  "Outside counsel is expensive",
                  "Confidentiality limits what tools may touch documents"],
        "trigger": "A regulatory change or a review backlog blocking deals.",
        "objection": "\"Where does our privileged data go, and who sees it?\"",
        "buying_role": "Recommends within legal; security review is the gate.",
    },
    "Property Managers & Landlords": {
        "title": "A property manager or portfolio landlord",
        "context": "Coordinates tenants, maintenance and payments across "
                   "properties, largely by phone, email and spreadsheet.",
        "goals": ["Keep occupancy high and arrears low",
                  "Stop coordinating maintenance manually",
                  "Manage more units without more staff"],
        "pains": ["Tenant communication is scattered across channels",
                  "Maintenance coordination eats the working day",
                  "Compliance paperwork differs by jurisdiction"],
        "trigger": "Portfolio growth that breaks the manual process.",
        "objection": "\"Will tenants actually use it?\"",
        "buying_role": "Owner or managing agent decides; priced per unit.",
    },
    "Agencies & Freelancers": {
        "title": "An independent professional or small agency owner",
        "context": "Sells their own time, so anything that isn't billable is "
                   "overhead they feel directly.",
        "goals": ["Spend more hours on billable work",
                  "Look credible to larger clients",
                  "Get paid faster with less chasing"],
        "pains": ["Admin competes directly with billable time",
                  "Income is irregular, so fixed costs hurt",
                  "Client work always takes priority over own systems"],
        "trigger": "Winning a client that strains their current setup.",
        "objection": "\"That's another monthly cost against uncertain income.\"",
        "buying_role": "Decides alone, monthly billing, cancels when work "
                       "slows.",
    },
}

# Segments whose buyer and user are different people. Where the analyzer found
# both, the report should say so explicitly - it is the single most common
# reason a product with happy users fails to sell.
_SPLIT_BUYER_PAIRS = [
    ({"Consumers"}, {"Schools & Educators"},
     "The people who use this (students/individuals) are not the people who "
     "would pay for it (the institution). Those are two different sales, and "
     "usually two different products: one has to be loved, the other has to be "
     "justified on a budget line."),
    ({"Consumers"}, {"Enterprises", "Small & Medium Businesses"},
     "The user and the payer are different people here. Adoption by users does "
     "not automatically produce revenue - something has to convert enthusiasm "
     "into a purchase order."),
    ({"Developers"}, {"Enterprises"},
     "Developers adopt, management pays. Plan for a free tier that engineers "
     "choose themselves and a paid tier someone signs off once it matters."),
]


def build(profile, limit: int = 3) -> List[Persona]:
    """Personas for an IdeaProfile, most specific segment first."""
    segments = list(getattr(profile, "customer_segments", None) or [])
    if not segments and getattr(profile, "customer", None):
        segments = [profile.customer]
    out: List[Persona] = []
    for i, seg in enumerate(segments[:limit]):
        tpl = _TEMPLATES.get(seg)
        if not tpl:
            continue
        out.append(Persona(segment=seg, is_primary=(i == 0), **tpl))
    return out


def buyer_user_note(personas: List[Persona]) -> Optional[str]:
    """Flag the split-buyer problem when the segments imply one."""
    segs = {p.segment for p in personas}
    for group_a, group_b, note in _SPLIT_BUYER_PAIRS:
        if segs & group_a and segs & group_b:
            return note
    return None


def limitation_note(personas: List[Persona]) -> Optional[str]:
    """The caveat the report carries whenever personas were shown."""
    if not personas:
        return None
    return (
        "Customer personas are generated from the customer segment the idea's "
        "own wording matched, using fixed templates - they are hypotheses to "
        "test, not research findings. The knowledge base records companies, "
        "not their buyers, so nothing in that section is measured evidence. "
        "Five interviews with real people in the primary segment will tell you "
        "more than the section does, and may contradict it.")
