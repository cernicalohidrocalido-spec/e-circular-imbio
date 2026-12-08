import { json, texto, hashIp, excedeLimite, leerJson } from "../../lib/comun.js";

const TIPOS = ["cerrado", "datos", "abierto", "otro"];

export async function onRequestPost({ request, env }) {
  let b;
  try { b = await leerJson(request, 4000); } catch { return json({ ok: false, error: "Solicitud inválida" }, 400); }
  if (b.sitio) return json({ ok: true }); // trampa para robots
  const lugar = texto(b.lugar, 80), dir = texto(b.directorio, 20), tipo = texto(b.tipo, 20), com = texto(b.comentario, 500);
  if (!lugar || !["reparar", "acopio", "registro"].includes(dir) || !TIPOS.includes(tipo)) return json({ ok: false, error: "Faltan datos" }, 400);
  const ip = await hashIp(request);
  if (await excedeLimite(env.DB, "reportes", ip, 15)) return json({ ok: false, error: "Recibimos muchos reportes desde tu conexión hoy. Intenta mañana." }, 429);
  await env.DB.prepare("INSERT INTO reportes (lugar, directorio, nombre, tipo, comentario, ip_hash) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(lugar, dir, texto(b.nombre, 160), tipo, com, ip).run();
  return json({ ok: true });
}
