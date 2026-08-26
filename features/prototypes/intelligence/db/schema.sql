-- ============================================================================
--  ValWithProof — Prototype Intelligence Engine
--  Startup knowledge graph (SQLite)
--
--  Design rules:
--    * Every fact carries provenance. A row you cannot trace to a source is a bug.
--    * Observed facts and derived facts never share a table without a flag saying
--      which is which — the whole product is called ValWithProof.
--    * The graph is nodes + typed edges, but stored relationally so it stays
--      queryable with plain SQL and needs no graph server.
--    * Build is idempotent: re-running a pipeline stage must converge, not append.
--
--  Apply with:  sqlite3 intelligence/db/graph.db < intelligence/db/schema.sql
-- ============================================================================

-- Journal mode is set by the connection helper, not here: WAL needs shared memory
-- and silently fails on network or FUSE-mounted volumes, so it is negotiated at
-- runtime with a rollback-journal fallback.
PRAGMA foreign_keys = ON;

-- ---------------------------------------------------------------- provenance

CREATE TABLE IF NOT EXISTS source (
    id              TEXT PRIMARY KEY,           -- matches sources.registry.json
    name            TEXT NOT NULL,
    kind            TEXT NOT NULL,              -- local | api | curated
    licence         TEXT,
    trust           REAL NOT NULL DEFAULT 0.5,  -- 0..1, weights conflicting facts
    enabled         INTEGER NOT NULL DEFAULT 1,
    registered_at   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS dataset (
    id              TEXT PRIMARY KEY,           -- content hash, stable across renames
    source_id       TEXT NOT NULL REFERENCES source(id),
    path            TEXT NOT NULL,
    filename        TEXT NOT NULL,
    category        TEXT NOT NULL,              -- from categoryTaxonomy
    category_conf   REAL NOT NULL,
    rows            INTEGER NOT NULL,
    columns         INTEGER NOT NULL,
    bytes           INTEGER NOT NULL,
    content_hash    TEXT NOT NULL,
    schema_json     TEXT NOT NULL,              -- inferred column types + roles
    weight          REAL NOT NULL DEFAULT 0,    -- modelling weight from taxonomy
    ingested_at     TEXT NOT NULL,
    UNIQUE (source_id, content_hash)
);

CREATE INDEX IF NOT EXISTS idx_dataset_category ON dataset(category);

-- ------------------------------------------------------------------- company

-- One row per real-world company after cross-source deduplication.
CREATE TABLE IF NOT EXISTS company (
    id              TEXT PRIMARY KEY,           -- deterministic hash of canonical name + domain
    name            TEXT NOT NULL,
    normalized_name TEXT NOT NULL,
    domain          TEXT,
    country         TEXT,
    founded_year    INTEGER,
    description     TEXT,                       -- longest description seen across sources
    description_len INTEGER NOT NULL DEFAULT 0,
    source_count    INTEGER NOT NULL DEFAULT 1, -- corroboration: how many sources agree
    first_seen      TEXT NOT NULL,
    last_seen       TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_company_norm   ON company(normalized_name);
CREATE INDEX IF NOT EXISTS idx_company_domain ON company(domain);

-- Which dataset rows collapsed into which company. Keeps dedupe auditable and
-- reversible — you can always see what was merged and on what evidence.
CREATE TABLE IF NOT EXISTS company_mention (
    company_id      TEXT NOT NULL REFERENCES company(id) ON DELETE CASCADE,
    dataset_id      TEXT NOT NULL REFERENCES dataset(id) ON DELETE CASCADE,
    row_index       INTEGER NOT NULL,
    raw_name        TEXT NOT NULL,
    match_strategy  TEXT NOT NULL,              -- domain | exact-name | normalized-name | fuzzy
    match_score     REAL NOT NULL,
    PRIMARY KEY (company_id, dataset_id, row_index)
);

CREATE INDEX IF NOT EXISTS idx_mention_dataset ON company_mention(dataset_id);

-- ------------------------------------------------------- extracted signals

-- Requirement 7. One row per (company, signal type, value) with provenance and
-- confidence, so competing claims from different sources can coexist and be
-- resolved by trust rather than by last-write-wins.
CREATE TABLE IF NOT EXISTS signal (
    company_id      TEXT NOT NULL REFERENCES company(id) ON DELETE CASCADE,
    kind            TEXT NOT NULL,              -- see signal_kind below
    value           TEXT NOT NULL,              -- canonical key, e.g. 'healthcare'
    confidence      REAL NOT NULL,
    extractor       TEXT NOT NULL,              -- lexicon | classifier | tag-map | declared
    dataset_id      TEXT REFERENCES dataset(id) ON DELETE SET NULL,
    PRIMARY KEY (company_id, kind, value, extractor)
);

CREATE INDEX IF NOT EXISTS idx_signal_kind_value ON signal(kind, value);
CREATE INDEX IF NOT EXISTS idx_signal_company    ON signal(company_id);

-- Closed vocabulary for signal.kind. Enforced by the loader, documented here.
CREATE TABLE IF NOT EXISTS signal_kind (
    kind        TEXT PRIMARY KEY,
    label       TEXT NOT NULL,
    observed    INTEGER NOT NULL   -- 1 = read from data, 0 = derived by rules
);

INSERT OR IGNORE INTO signal_kind (kind, label, observed) VALUES
    ('industry',      'Industry',        1),
    ('businessModel', 'Business model',  1),
    ('targetUser',    'Target user',     1),
    ('monetization',  'Monetization',    1),
    ('platform',      'Platform',        1),
    ('feature',       'Feature',         1),
    ('workflow',      'Workflow',        0),
    ('dashboard',     'Dashboard',       0),
    ('module',        'Module',          0);

-- --------------------------------------------------- learned co-occurrence

-- Requirement 8, learnable half. P(b | a) mined from real tag lists.
-- This is genuine supervision: tag co-occurrence is observed, not invented.
CREATE TABLE IF NOT EXISTS cooccurrence (
    kind            TEXT NOT NULL,              -- which signal space, usually 'feature'
    a               TEXT NOT NULL,
    b               TEXT NOT NULL,
    support         INTEGER NOT NULL,           -- companies with both
    count_a         INTEGER NOT NULL,
    count_b         INTEGER NOT NULL,
    confidence      REAL NOT NULL,              -- P(b|a) = support / count_a
    lift            REAL NOT NULL,              -- P(b|a) / P(b); >1 means real association
    PRIMARY KEY (kind, a, b)
);

CREATE INDEX IF NOT EXISTS idx_cooc_a ON cooccurrence(kind, a, lift DESC);

-- ------------------------------------------------------------- typed edges

-- Generic graph edge. Node ids are namespaced: 'company:<id>', 'feature:<key>',
-- 'industry:<key>', 'structure:<id>', 'module:<key>'.
CREATE TABLE IF NOT EXISTS edge (
    src         TEXT NOT NULL,
    rel         TEXT NOT NULL,   -- HAS_FEATURE | IN_INDUSTRY | SERVES | MONETIZES_BY
                                 -- RUNS_ON | IMPLEMENTS | SIMILAR_TO | REQUIRES | EXPOSES
    dst         TEXT NOT NULL,
    weight      REAL NOT NULL DEFAULT 1.0,
    observed    INTEGER NOT NULL DEFAULT 1,
    PRIMARY KEY (src, rel, dst)
);

CREATE INDEX IF NOT EXISTS idx_edge_dst ON edge(dst, rel);
CREATE INDEX IF NOT EXISTS idx_edge_rel ON edge(rel, weight DESC);

-- ------------------------------------------- curated structure ground truth

-- Requirement 8, supervised half. Hand-labelled real products: the ONLY place
-- prototype structure is observed rather than inferred. Small on purpose —
-- correctness matters far more than volume here.
CREATE TABLE IF NOT EXISTS structure (
    id              TEXT PRIMARY KEY,
    product         TEXT NOT NULL,
    vendor          TEXT,
    industry        TEXT NOT NULL,
    business_model  TEXT,
    platform        TEXT,
    -- 'observed'  someone looked at the real product and recorded what is there
    -- 'documented' taken from the vendor's own public docs or sitemap
    -- 'archetype'  generalised pattern, NOT a claim about any real product
    provenance      TEXT NOT NULL CHECK (provenance IN ('observed', 'documented', 'archetype')),
    evidence_url    TEXT,
    captured_at     TEXT,
    curator         TEXT,
    confidence      REAL NOT NULL DEFAULT 1.0,
    body_json       TEXT NOT NULL,              -- full record, validated against seed-structure.schema.json
    CHECK (provenance = 'archetype' OR evidence_url IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_structure_industry ON structure(industry, provenance);

-- Flattened structure elements, so retrieval can score without parsing JSON.
CREATE TABLE IF NOT EXISTS structure_element (
    structure_id    TEXT NOT NULL REFERENCES structure(id) ON DELETE CASCADE,
    element_type    TEXT NOT NULL,   -- page | dashboard | widget | nav | flow | admin
                                     -- entity | api | auth | payment | notification | analytics
    element_key     TEXT NOT NULL,
    element_label   TEXT,
    persona         TEXT,
    payload_json    TEXT,
    PRIMARY KEY (structure_id, element_type, element_key)
);

CREATE INDEX IF NOT EXISTS idx_element_type ON structure_element(element_type, element_key);

-- Links curated structures to the features that justify them. This is the join
-- that turns "companies like yours have feature X" into "so they need page Y".
CREATE TABLE IF NOT EXISTS structure_feature (
    structure_id    TEXT NOT NULL REFERENCES structure(id) ON DELETE CASCADE,
    feature_key     TEXT NOT NULL,
    PRIMARY KEY (structure_id, feature_key)
);

CREATE INDEX IF NOT EXISTS idx_structure_feature ON structure_feature(feature_key);

-- ----------------------------------------------------------------- indexes

-- Sparse tf-idf vectors for the similarity engine, exported to JSON for the
-- Node runtime. Kept here too so similarity can be debugged in SQL.
CREATE TABLE IF NOT EXISTS company_vector (
    company_id  TEXT PRIMARY KEY REFERENCES company(id) ON DELETE CASCADE,
    dim         INTEGER NOT NULL,
    terms_json  TEXT NOT NULL,      -- {termIndex: weight}, L2-normalised
    norm        REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS vector_vocab (
    term        TEXT PRIMARY KEY,
    idx         INTEGER NOT NULL UNIQUE,
    df          INTEGER NOT NULL,
    idf         REAL NOT NULL
);

-- ------------------------------------------------------------ build ledger

-- Every pipeline run appends here. Makes builds reproducible and diffable.
CREATE TABLE IF NOT EXISTS build_run (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    stage       TEXT NOT NULL,
    started_at  TEXT NOT NULL,
    finished_at TEXT,
    status      TEXT NOT NULL,      -- running | ok | failed
    rows_in     INTEGER,
    rows_out    INTEGER,
    detail_json TEXT
);

-- --------------------------------------------------------------- views

-- Convenience: strongest signal per company per kind, trust-weighted.
CREATE VIEW IF NOT EXISTS v_company_profile AS
SELECT
    c.id            AS company_id,
    c.name          AS name,
    c.description   AS description,
    s.kind          AS kind,
    s.value         AS value,
    MAX(s.confidence) AS confidence
FROM company c
JOIN signal s ON s.company_id = c.id
GROUP BY c.id, s.kind, s.value;

-- Coverage report: which structure elements have real evidence behind them.
CREATE VIEW IF NOT EXISTS v_structure_coverage AS
SELECT
    st.industry,
    st.provenance,
    se.element_type,
    COUNT(DISTINCT st.id)      AS structures,
    COUNT(DISTINCT se.element_key) AS distinct_elements
FROM structure st
LEFT JOIN structure_element se ON se.structure_id = st.id
GROUP BY st.industry, st.provenance, se.element_type;
