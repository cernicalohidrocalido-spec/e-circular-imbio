-- Migración 2026-12-09: visitas de verificación en campo.
CREATE TABLE IF NOT EXISTS visitas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  origen TEXT NOT NULL,            -- composta | registro
  origen_id INTEGER NOT NULL,
  nombre TEXT,
  fecha TEXT,                      -- fecha programada (AAAA-MM-DD)
  hora TEXT,
  responsable TEXT,
  estado TEXT NOT NULL DEFAULT 'programada',  -- programada | realizada | cancelada
  realizada_en TEXT,
  resultado TEXT,                  -- cumple | observaciones | no_cumple | no_localizado
  checklist TEXT,                  -- JSON
  observaciones TEXT,
  atendio TEXT,
  lat REAL, lon REAL, precision_m REAL,
  nota TEXT,
  creado TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS visitas_origen ON visitas (origen, origen_id);
CREATE INDEX IF NOT EXISTS visitas_estado ON visitas (estado, fecha);
CREATE TABLE IF NOT EXISTS visita_fotos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  visita_id INTEGER NOT NULL,
  foto TEXT NOT NULL,              -- imagen JPEG reducida (data URL)
  creado TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS visita_fotos_v ON visita_fotos (visita_id);
