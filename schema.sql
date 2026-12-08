CREATE TABLE IF NOT EXISTS reportes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lugar TEXT NOT NULL, directorio TEXT NOT NULL, nombre TEXT, tipo TEXT NOT NULL, comentario TEXT,
  ip_hash TEXT, creado TEXT NOT NULL DEFAULT (datetime('now')), estado TEXT NOT NULL DEFAULT 'pendiente'
);
CREATE TABLE IF NOT EXISTS registros (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  publico TEXT NOT NULL, privado TEXT, ip_hash TEXT, lat REAL, lon REAL, verificado_en TEXT,
  creado TEXT NOT NULL DEFAULT (datetime('now')), estado TEXT NOT NULL DEFAULT 'pendiente'
);
CREATE TABLE IF NOT EXISTS ajustes (
  lugar TEXT PRIMARY KEY, verificado INTEGER NOT NULL DEFAULT 0, cerrado INTEGER NOT NULL DEFAULT 0,
  verificado_en TEXT, nota TEXT, actualizado TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS reportes_ip ON reportes (ip_hash, creado);
CREATE INDEX IF NOT EXISTS registros_ip ON registros (ip_hash, creado);
