import { json, texto } from "../../lib/comun.js";

const NOMBRE = { tierra_viva: "Negocio Tierra Viva", repara: "Aquí se Repara", segunda_vida: "Segunda Vida", reciclaje: "Punto de Reciclaje" };

// Verificación pública de un distintivo por su folio (solo datos públicos).
export async function onRequestGet({ request, env }) {
  const folio = texto(new URL(request.url).searchParams.get("folio"), 20).toUpperCase();
  if (!/^[A-Z]{2}-\d{4}-\d{3,4}$/.test(folio)) return json({ ok: false, error: "Folio no válido" }, 400);
  const d = await env.DB.prepare("SELECT folio, tipo, nombre, colonia, municipio, emitido, vence, estado FROM distintivos WHERE folio = ?").bind(folio).first();
  if (!d) return json({ ok: false, error: "No encontramos ese folio." }, 404, { "Cache-Control": "public, max-age=60" });
  const hoy = new Date(Date.now() - 6 * 3600000).toISOString().slice(0, 10);
  const vigente = d.estado === "vigente" && (!d.vence || d.vence >= hoy);
  return json({ ok: true, ...d, programa: NOMBRE[d.tipo] || d.tipo, vigente, situacion: d.estado === "revocado" ? "revocado" : vigente ? "vigente" : "vencido" }, 200, { "Cache-Control": "public, max-age=120" });
}
