import { json, texto, hashIp, excedeLimite, leerJson, sha256, tokenAleatorio, BOLSA, BOLSA_CATEGORIAS } from "../../../lib/comun.js";

// Lista pública: solo publicaciones aprobadas y vigentes, sin datos privados; y el contador de impacto.
export async function onRequestGet({ env }) {
  const pub = await env.DB.prepare(`SELECT id, segmento, tipo, titulo, descripcion, categoria, cantidad, municipio, colonia, contacto_nombre, contacto_publico, publicado_en, vence
    FROM publicaciones WHERE estado = 'publicado' AND vence >= date('now') ORDER BY publicado_en DESC LIMIT 300`).all();
  const imp = await env.DB.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(kg), 0) AS kg FROM publicaciones WHERE estado = 'entregado' AND tipo IN ('regalo', 'intercambio', 'ofrezco')`).first();
  return json({ publicaciones: pub.results, impacto: { entregados: imp.n, kg: Math.round(imp.kg) } }, 200, { "Cache-Control": "public, max-age=60" });
}

export async function onRequestPost({ request, env }) {
  let b;
  try { b = await leerJson(request, 6000); } catch { return json({ ok: false, error: "Solicitud inválida" }, 400); }
  if (b.sitio) return json({ ok: true });
  const seg = texto(b.segmento, 12), tipo = texto(b.tipo, 12), cat = texto(b.categoria, 20);
  if (!BOLSA[seg] || !BOLSA[seg].includes(tipo) || !BOLSA_CATEGORIAS.includes(cat)) return json({ ok: false, error: "Elige el tipo de publicación y la categoría." }, 400);
  const titulo = texto(b.titulo, 90), contacto = texto(b.contacto_publico, 120);
  if (!titulo || !contacto || !texto(b.municipio, 60)) return json({ ok: false, error: "Faltan el título, el municipio o el contacto." }, 400);
  if (!b.acepta) return json({ ok: false, error: "Es necesario aceptar el aviso de privacidad." }, 400);
  const kg = Math.min(Math.max(parseFloat(b.kg) || 0, 0), 50000);
  const ip = await hashIp(request);
  if (await excedeLimite(env.DB, "publicaciones", ip, 6)) return json({ ok: false, error: "Recibimos varias publicaciones desde tu conexión hoy. Intenta mañana." }, 429);
  const token = tokenAleatorio(24);
  const r = await env.DB.prepare(`INSERT INTO publicaciones (segmento, tipo, titulo, descripcion, categoria, cantidad, kg, municipio, colonia, contacto_nombre, contacto_publico, privado, token_hash, ip_hash)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(seg, tipo, titulo, texto(b.descripcion, 600), cat, texto(b.cantidad, 60), kg, texto(b.municipio, 60), texto(b.colonia, 80),
      texto(b.contacto_nombre, 80), contacto, JSON.stringify({ correo: texto(b.correo, 120), empresa: texto(b.empresa, 120) }), await sha256(token), ip).run();
  const id = r.meta && r.meta.last_row_id;
  return json({ ok: true, id, enlace: "/?pub=" + id + "&t=" + token + "#bolsa" });
}
