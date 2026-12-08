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
CREATE TABLE IF NOT EXISTS publicaciones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  segmento TEXT NOT NULL, tipo TEXT NOT NULL, titulo TEXT NOT NULL, descripcion TEXT, categoria TEXT,
  cantidad TEXT, kg REAL, municipio TEXT, colonia TEXT, contacto_nombre TEXT, contacto_publico TEXT, privado TEXT,
  token_hash TEXT NOT NULL, ip_hash TEXT, estado TEXT NOT NULL DEFAULT 'pendiente',
  creado TEXT NOT NULL DEFAULT (datetime('now')), publicado_en TEXT, vence TEXT, cerrado_en TEXT
);
CREATE INDEX IF NOT EXISTS publicaciones_estado ON publicaciones (estado, vence);
CREATE INDEX IF NOT EXISTS publicaciones_ip ON publicaciones (ip_hash, creado);
