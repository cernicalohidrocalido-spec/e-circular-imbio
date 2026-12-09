-- Migración 2026-12-09: actas de visita con firma electrónica simple y huella de integridad.
ALTER TABLE visitas ADD COLUMN token TEXT;
ALTER TABLE visitas ADD COLUMN caracter_atendio TEXT;
ALTER TABLE visitas ADD COLUMN cargo_responsable TEXT;
ALTER TABLE visitas ADD COLUMN domicilio TEXT;
ALTER TABLE visitas ADD COLUMN firma_atendio TEXT;
ALTER TABLE visitas ADD COLUMN firma_responsable TEXT;
ALTER TABLE visitas ADD COLUMN firmado_en TEXT;
ALTER TABLE visitas ADD COLUMN huella TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS visitas_token ON visitas (token);
