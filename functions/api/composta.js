import { json, texto, hashIp, excedeLimite, leerJson } from "../../lib/comun.js";

const GIROS = ["fruteria", "floreria", "tienda", "restaurante", "mercado", "otro"];

// Negocios aliados del programa de composta (solo nombre, giro y colonia).
export async function onRequestGet({ env }) {
  const r = await env.DB.prepare("SELECT negocio, giro, colonia, aprobado_en FROM composta WHERE estado = 'aprobado' ORDER BY negocio").all();
  return json({ aliados: r.results }, 200, { "Cache-Control": "public, max-age=120" });
}

export async function onRequestPost({ request, env }) {
  let b;
  try { b = await leerJson(request, 5000); } catch { return json({ ok: false, error: "Solicitud inválida" }, 400); }
  if (b.sitio) return json({ ok: true });
  const negocio = texto(b.negocio, 120), giro = texto(b.giro, 20), domicilio = texto(b.domicilio, 200), tel = texto(b.telefono, 30);
  if (!negocio || !domicilio || !tel || !GIROS.includes(giro)) return json({ ok: false, error: "Faltan el nombre del negocio, el giro, el domicilio o el teléfono." }, 400);
  if (!b.acepta) return json({ ok: false, error: "Es necesario aceptar el aviso de privacidad." }, 400);
  const ip = await hashIp(request);
  if (await excedeLimite(env.DB, "composta", ip, 5)) return json({ ok: false, error: "Recibimos varias inscripciones desde tu conexión hoy. Intenta mañana." }, 429);
  const mod = ["recoleccion", "entrega"].includes(b.modalidad) ? b.modalidad : "recoleccion";
  await env.DB.prepare("INSERT INTO composta (negocio, giro, domicilio, colonia, telefono, contacto, correo, modalidad, kg_semana, comentarios, ip_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(negocio, giro, domicilio, texto(b.colonia, 100), tel, texto(b.contacto, 120), texto(b.correo, 120), mod, texto(b.kg_semana, 40), texto(b.comentarios, 400), ip).run();
  return json({ ok: true });
}
