import { json, texto } from "../../lib/comun.js";
import { datosActa, huellaActa } from "../../lib/acta.js";

// Consulta pública de un acta por su enlace (token aleatorio): datos, fotos e integridad.
export async function onRequestGet({ request, env }) {
  const u = new URL(request.url), t = texto(u.searchParams.get("t"), 40);
  if (!/^[A-Za-z0-9]{16,40}$/.test(t)) return json({ ok: false, error: "Enlace no válido" }, 400);
  const v = await env.DB.prepare("SELECT * FROM visitas WHERE token = ?").bind(t).first();
  if (!v) return json({ ok: false, error: "No encontramos esta acta." }, 404);
  const foto = parseInt(u.searchParams.get("foto"), 10);
  if (foto) {
    const f = await env.DB.prepare("SELECT foto FROM visita_fotos WHERE id = ? AND visita_id = ?").bind(foto, v.id).first();
    const m = f && f.foto.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
    if (!m) return json({ ok: false, error: "No existe" }, 404);
    return new Response(Uint8Array.from(atob(m[2]), c => c.charCodeAt(0)), { headers: { "Content-Type": m[1], "Cache-Control": "private, max-age=86400" } });
  }
  const a = await datosActa(env.DB, v);
  let integridad = "borrador";
  if (v.firmado_en) integridad = (await huellaActa(a)) === v.huella ? "integra" : "alterada";
  return json({ ok: true, acta: a, huella: v.huella || "", integridad }, 200, { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" });
}
