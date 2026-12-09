-- Evolução: inscrição de jovens, categorias, LGPD, QR e presença

-- Papel mesário/operacional
DO $$ BEGIN
  ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'STAFF';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Campos da competição (configuráveis)
ALTER TABLE championships ADD COLUMN IF NOT EXISTS logo_url VARCHAR(500);
ALTER TABLE championships ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE championships ADD COLUMN IF NOT EXISTS location VARCHAR(300);
ALTER TABLE championships ADD COLUMN IF NOT EXISTS regulation TEXT;
ALTER TABLE championships ADD COLUMN IF NOT EXISTS registration_start DATE;
ALTER TABLE championships ADD COLUMN IF NOT EXISTS registration_end DATE;
ALTER TABLE championships ADD COLUMN IF NOT EXISTS max_teams INT DEFAULT 64;
ALTER TABLE championships ADD COLUMN IF NOT EXISTS athlete_goal INT DEFAULT 360;
ALTER TABLE championships ADD COLUMN IF NOT EXISTS max_athletes INT DEFAULT 360;
ALTER TABLE championships ADD COLUMN IF NOT EXISTS max_athletes_per_team INT DEFAULT 20;
ALTER TABLE championships ADD COLUMN IF NOT EXISTS age_min INT DEFAULT 9;
ALTER TABLE championships ADD COLUMN IF NOT EXISTS age_max INT DEFAULT 15;
ALTER TABLE championships ADD COLUMN IF NOT EXISTS age_reference_date DATE;
ALTER TABLE championships ADD COLUMN IF NOT EXISTS terms_participation TEXT;
ALTER TABLE championships ADD COLUMN IF NOT EXISTS terms_image_use TEXT;
ALTER TABLE championships ADD COLUMN IF NOT EXISTS terms_version VARCHAR(40) DEFAULT 'v1';
ALTER TABLE championships ADD COLUMN IF NOT EXISTS primary_color VARCHAR(20);
ALTER TABLE championships ADD COLUMN IF NOT EXISTS secondary_color VARCHAR(20);
ALTER TABLE championships ADD COLUMN IF NOT EXISTS registrations_open BOOLEAN DEFAULT false;

-- Categorias por faixa etária
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  championship_id TEXT NOT NULL,
  name VARCHAR(120) NOT NULL,
  age_min INT NOT NULL,
  age_max INT NOT NULL,
  max_slots INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS categories_championship_id_idx ON categories (championship_id);

-- Dados do responsável / inscrição da equipe
ALTER TABLE teams ADD COLUMN IF NOT EXISTS responsible_name VARCHAR(200);
ALTER TABLE teams ADD COLUMN IF NOT EXISTS responsible_cpf VARCHAR(14);
ALTER TABLE teams ADD COLUMN IF NOT EXISTS phone VARCHAR(30);
ALTER TABLE teams ADD COLUMN IF NOT EXISTS email VARCHAR(255);
ALTER TABLE teams ADD COLUMN IF NOT EXISTS city VARCHAR(120);
ALTER TABLE teams ADD COLUMN IF NOT EXISTS category_id TEXT;
ALTER TABLE teams ADD COLUMN IF NOT EXISTS registration_status VARCHAR(30) DEFAULT 'PENDING';

-- Dados de identificação do atleta (prestação de contas)
ALTER TABLE players ADD COLUMN IF NOT EXISTS birth_date DATE;
ALTER TABLE players ADD COLUMN IF NOT EXISTS document_type VARCHAR(10);
ALTER TABLE players ADD COLUMN IF NOT EXISTS document_number VARCHAR(30);
ALTER TABLE players ADD COLUMN IF NOT EXISTS guardian_name VARCHAR(200);
ALTER TABLE players ADD COLUMN IF NOT EXISTS guardian_cpf VARCHAR(14);
ALTER TABLE players ADD COLUMN IF NOT EXISTS guardian_phone VARCHAR(30);
ALTER TABLE players ADD COLUMN IF NOT EXISTS guardian_email VARCHAR(255);
ALTER TABLE players ADD COLUMN IF NOT EXISTS category_id TEXT;
ALTER TABLE players ADD COLUMN IF NOT EXISTS championship_id TEXT;
ALTER TABLE players ADD COLUMN IF NOT EXISTS registration_number VARCHAR(40);
ALTER TABLE players ADD COLUMN IF NOT EXISTS registration_status VARCHAR(30) DEFAULT 'PENDING';
ALTER TABLE players ADD COLUMN IF NOT EXISTS qr_token VARCHAR(64);
ALTER TABLE players ADD COLUMN IF NOT EXISTS age_at_reference INT;

CREATE UNIQUE INDEX IF NOT EXISTS players_qr_token_uidx ON players (qr_token) WHERE qr_token IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS players_championship_id_idx ON players (championship_id);
CREATE INDEX IF NOT EXISTS players_document_number_idx ON players (document_number);
CREATE INDEX IF NOT EXISTS players_registration_status_idx ON players (registration_status);

-- Autorizações LGPD / responsável
CREATE TABLE IF NOT EXISTS consent_records (
  id TEXT PRIMARY KEY,
  championship_id TEXT NOT NULL,
  player_id TEXT NOT NULL,
  team_id TEXT,
  guardian_name VARCHAR(200) NOT NULL,
  guardian_cpf VARCHAR(14) NOT NULL,
  term_type VARCHAR(40) NOT NULL,
  term_version VARCHAR(40) NOT NULL,
  term_text TEXT NOT NULL,
  accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ip_address VARCHAR(64),
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS consent_records_player_id_idx ON consent_records (player_id);
CREATE INDEX IF NOT EXISTS consent_records_championship_id_idx ON consent_records (championship_id);

-- Presença diária
CREATE TABLE IF NOT EXISTS attendances (
  id TEXT PRIMARY KEY,
  championship_id TEXT NOT NULL,
  player_id TEXT NOT NULL,
  attendance_date DATE NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  recorded_by TEXT,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ,
  UNIQUE (player_id, attendance_date)
);
CREATE INDEX IF NOT EXISTS attendances_championship_id_idx ON attendances (championship_id);
CREATE INDEX IF NOT EXISTS attendances_date_idx ON attendances (attendance_date);

-- Auditoria administrativa
CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  championship_id TEXT,
  entity_type VARCHAR(60) NOT NULL,
  entity_id TEXT NOT NULL,
  action VARCHAR(60) NOT NULL,
  changes_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS audit_logs_championship_id_idx ON audit_logs (championship_id);
CREATE INDEX IF NOT EXISTS audit_logs_entity_idx ON audit_logs (entity_type, entity_id);
