-- Migración 2026-12-09: administración ampliada y distintivos con folio verificable.
ALTER TABLE composta ADD COLUMN notas TEXT;
ALTER TABLE composta ADD COLUMN dia_recoleccion TEXT;
ALTER TABLE composta ADD COLUMN actualizado TEXT;
ALTER TABLE registros ADD COLUMN notas TEXT;
CREATE TABLE IF NOT EXISTS distintivos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  folio TEXT NOT NULL UNIQUE,
  tipo TEXT NOT NULL,
  nombre TEXT NOT NULL,
  lema TEXT,
  colonia TEXT,
  municipio TEXT,
  origen TEXT,
  origen_id INTEGER,
  emitido TEXT NOT NULL,
  vence TEXT,
  estado TEXT NOT NULL DEFAULT 'vigente',
  nota TEXT,
  creado TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS distintivos_origen ON distintivos (origen, origen_id);
CREATE TABLE IF NOT EXISTS bitacora (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  creado TEXT NOT NULL DEFAULT (datetime('now')),
  accion TEXT NOT NULL,
  objeto TEXT,
  detalle TEXT
);
