PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE,
 password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('admin','editor','lector')),
 active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS sessions (
 token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
 expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS services (
 id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE
);
CREATE TABLE IF NOT EXISTS processes (
 id TEXT PRIMARY KEY COLLATE NOCASE, service_id INTEGER NOT NULL REFERENCES services(id),
 name TEXT NOT NULL, stage TEXT NOT NULL, responsible TEXT NOT NULL DEFAULT '',
 rfi_id TEXT NOT NULL DEFAULT '', tender_id TEXT NOT NULL DEFAULT '',
 rfi_year INTEGER, tender_year INTEGER,
 predecessor_id TEXT REFERENCES processes(id), updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 version INTEGER NOT NULL DEFAULT 1,
 CHECK(length(trim(id)) > 0 AND length(trim(name)) > 0),
 CHECK(rfi_id = '' OR tender_id = '' OR lower(rfi_id) <> lower(tender_id)),
 CHECK(predecessor_id IS NULL OR lower(predecessor_id) <> lower(id))
);
CREATE TABLE IF NOT EXISTS audit_events (
 id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
 action TEXT NOT NULL, entity_id TEXT NOT NULL, event_time TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 details TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS process_records (
 id INTEGER PRIMARY KEY,
 process_id TEXT NOT NULL REFERENCES processes(id),
 category TEXT NOT NULL CHECK(category IN ('rfi','licitacion','contrato','implementacion','continuidad')),
 kind TEXT NOT NULL, description TEXT NOT NULL, event_date TEXT NOT NULL DEFAULT '',
 responsible TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT '',
 created_by INTEGER NOT NULL REFERENCES users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(length(trim(kind)) > 0 AND length(trim(description)) > 0)
);
CREATE INDEX IF NOT EXISTS idx_records_process ON process_records(process_id,category);
CREATE TABLE IF NOT EXISTS market_questions (
 id INTEGER PRIMARY KEY, process_id TEXT NOT NULL REFERENCES processes(id),
 category TEXT NOT NULL CHECK(category IN ('rfi','licitacion')),
 question TEXT NOT NULL, provider TEXT NOT NULL, question_date TEXT NOT NULL,
 answer TEXT NOT NULL DEFAULT '', answered_by TEXT NOT NULL DEFAULT '', answer_date TEXT NOT NULL DEFAULT '',
 created_by INTEGER NOT NULL REFERENCES users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS tender_offers (
 id INTEGER PRIMARY KEY, process_id TEXT NOT NULL REFERENCES processes(id),
 tender_id TEXT NOT NULL, provider TEXT NOT NULL, reference TEXT NOT NULL,
 amount INTEGER NOT NULL CHECK(amount>=0), technical_score INTEGER CHECK(technical_score BETWEEN 0 AND 100),
 comment TEXT NOT NULL DEFAULT '', created_by INTEGER NOT NULL REFERENCES users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(process_id,reference)
);
CREATE TABLE IF NOT EXISTS tender_recommendations (
 id INTEGER PRIMARY KEY, process_id TEXT NOT NULL REFERENCES processes(id),
 offer_id INTEGER NOT NULL REFERENCES tender_offers(id), rationale TEXT NOT NULL,
 created_by INTEGER NOT NULL REFERENCES users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS review_versions (
 id INTEGER PRIMARY KEY, process_id TEXT NOT NULL REFERENCES processes(id),
 category TEXT NOT NULL CHECK(category IN ('rfi','licitacion')),
 version INTEGER NOT NULL, description TEXT NOT NULL, reference TEXT NOT NULL DEFAULT '',
 created_by INTEGER NOT NULL REFERENCES users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(process_id,category,version)
);
CREATE TABLE IF NOT EXISTS review_observations (
 id INTEGER PRIMARY KEY, version_id INTEGER NOT NULL REFERENCES review_versions(id),
 area TEXT NOT NULL, reviewer TEXT NOT NULL, decision TEXT NOT NULL CHECK(decision IN ('observacion','conforme','rechazo')),
 comment TEXT NOT NULL, created_by INTEGER NOT NULL REFERENCES users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS review_attachments (
 id INTEGER PRIMARY KEY, version_id INTEGER NOT NULL REFERENCES review_versions(id),
 filename TEXT NOT NULL, content BLOB NOT NULL, sha256 TEXT NOT NULL,
 created_by INTEGER NOT NULL REFERENCES users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS contracts (
 id INTEGER PRIMARY KEY, process_id TEXT NOT NULL REFERENCES processes(id),
 reference TEXT NOT NULL, provider TEXT NOT NULL DEFAULT '', start_date TEXT NOT NULL,
 months INTEGER NOT NULL CHECK(months BETWEEN 1 AND 240),
 initial_amount INTEGER NOT NULL CHECK(initial_amount >= 0),
 created_by INTEGER NOT NULL REFERENCES users(id),
 UNIQUE(process_id,reference)
);
CREATE TABLE IF NOT EXISTS contract_changes (
 id INTEGER PRIMARY KEY, contract_id INTEGER NOT NULL REFERENCES contracts(id),
 description TEXT NOT NULL, amount INTEGER NOT NULL, status TEXT NOT NULL CHECK(status IN ('propuesta','aprobada')),
 created_by INTEGER NOT NULL REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS installments (
 id INTEGER PRIMARY KEY, contract_id INTEGER NOT NULL REFERENCES contracts(id),
 installment_number INTEGER NOT NULL, due_date TEXT NOT NULL,
 planned_amount INTEGER NOT NULL CHECK(planned_amount >= 0),
 UNIQUE(contract_id,installment_number)
);
CREATE TABLE IF NOT EXISTS financial_movements (
 id INTEGER PRIMARY KEY, installment_id INTEGER NOT NULL REFERENCES installments(id),
 type TEXT NOT NULL CHECK(type IN ('factura','nota_credito','pago','reverso')),
 amount INTEGER NOT NULL CHECK(amount > 0), reference TEXT NOT NULL,
 source_id INTEGER REFERENCES financial_movements(id), created_by INTEGER NOT NULL REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS contract_journal (
 id INTEGER PRIMARY KEY,
 contract_id INTEGER NOT NULL REFERENCES contracts(id),
 entry_type TEXT NOT NULL CHECK(entry_type IN ('hito','acuerdo','incidencia','entregable','cambio','aprendizaje')),
 subject TEXT NOT NULL, details TEXT NOT NULL, responsible TEXT NOT NULL DEFAULT '',
 due_date TEXT NOT NULL DEFAULT '', evidence_ref TEXT NOT NULL DEFAULT '',
 created_by INTEGER NOT NULL REFERENCES users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(length(trim(subject))>0 AND length(trim(details))>0)
);
CREATE INDEX IF NOT EXISTS idx_contract_journal ON contract_journal(contract_id,created_at,id);
