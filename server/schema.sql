CREATE TABLE IF NOT EXISTS organizations (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS environments (
  id TEXT NOT NULL,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  client_name TEXT NOT NULL DEFAULT '',
  unit_name TEXT NOT NULL DEFAULT '',
  building TEXT NOT NULL DEFAULT '',
  floor TEXT NOT NULL DEFAULT '',
  sector TEXT NOT NULL DEFAULT '',
  plan_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (organization_id, id)
);

CREATE TABLE IF NOT EXISTS assets (
  id TEXT NOT NULL,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  environment_id TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'asset',
  manufacturer TEXT NOT NULL DEFAULT '',
  model TEXT NOT NULL DEFAULT '',
  serial_number TEXT NOT NULL DEFAULT '',
  qr_signature TEXT NOT NULL DEFAULT '',
  qr_identifier TEXT NOT NULL DEFAULT '',
  x DOUBLE PRECISION,
  z DOUBLE PRECISION,
  positioned BOOLEAN NOT NULL DEFAULT FALSE,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (organization_id, id),
  CONSTRAINT assets_environment_fk FOREIGN KEY (organization_id, environment_id)
    REFERENCES environments(organization_id, id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS assets_qr_identifier_unique
  ON assets (organization_id, environment_id, qr_identifier)
  WHERE qr_identifier <> '';

CREATE INDEX IF NOT EXISTS assets_environment_idx
  ON assets (organization_id, environment_id);

CREATE TABLE IF NOT EXISTS audit_events (
  id BIGSERIAL PRIMARY KEY,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  actor_user_id TEXT,
  event_type TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- Operações offline versionadas e isoladas por organização.
CREATE TABLE IF NOT EXISTS offline_records (
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('maintenance-task', 'field-event')),
  record_id TEXT NOT NULL,
  environment_id TEXT NOT NULL,
  version INTEGER NOT NULL CHECK (version > 0),
  payload JSONB NOT NULL,
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (organization_id, entity_type, record_id),
  CONSTRAINT offline_record_environment_fk FOREIGN KEY (organization_id, environment_id)
    REFERENCES environments(organization_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS offline_records_environment_idx
  ON offline_records (organization_id, environment_id, updated_at);

-- Chave de idempotência: repetir o mesmo operationId não reaplica o evento.
CREATE TABLE IF NOT EXISTS offline_operations (
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  operation_id UUID NOT NULL,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('maintenance-task', 'field-event')),
  record_id TEXT NOT NULL,
  result_json JSONB NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (organization_id, operation_id)
);

CREATE INDEX IF NOT EXISTS offline_operations_record_idx
  ON offline_operations (organization_id, entity_type, record_id);


-- Plantas próprias do SMUPLOC. Não contêm nem alteram dados da nuvem SMUP.
CREATE TABLE IF NOT EXISTS environment_floorplans (
  organization_id UUID NOT NULL,
  environment_id TEXT NOT NULL,
  image_mime TEXT NOT NULL CHECK (image_mime IN ('image/png', 'image/jpeg', 'image/webp')),
  image_data BYTEA NOT NULL CHECK (octet_length(image_data) BETWEEN 1 AND 2097152),
  image_width INTEGER NOT NULL CHECK (image_width BETWEEN 1 AND 20000),
  image_height INTEGER NOT NULL CHECK (image_height BETWEEN 1 AND 20000),
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (organization_id, environment_id),
  CONSTRAINT floorplan_environment_fk FOREIGN KEY (organization_id, environment_id)
    REFERENCES environments(organization_id, id) ON DELETE CASCADE
);
