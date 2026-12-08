import { json, texto, leerJson, sha256 } from "../../../lib/comun.js";

// Quien publicó puede marcar su publicación como entregada o retirarla con su enlace privado.
export async function onRequestPost({ request, env }) {
  let b;
  try { b = await leerJson(request, 2000); } catch { return json({ ok: false, error: "Solicitud inválida" }, 400); }
  const id = parseInt(b.id, 10), token = texto(b.token, 60), accion = texto(b.accion, 20);
  if (!id || !token) return json({ ok: false, error: "Enlace inválido" }, 400);
  const p = await env.DB.prepare("SELECT id, titulo, estado, token_hash, vence FROM publicaciones WHERE id = ?").bind(id).first();
  if (!p || p.token_hash !== await sha256(token)) return json({ ok: false, error: "Enlace inválido" }, 403);
  if (accion === "consultar") return json({ ok: true, titulo: p.titulo, estado: p.estado, vence: p.vence });
  if (!["pendiente", "publicado"].includes(p.estado)) return json({ ok: false, error: "Esta publicación ya está cerrada." }, 400);
  if (accion === "entregado" || accion === "retirar") {
    await env.DB.prepare("UPDATE publicaciones SET estado = ?, cerrado_en = datetime('now') WHERE id = ?").bind(accion === "entregado" ? "entregado" : "retirado", id).run();
    return json({ ok: true });
  }
  if (accion === "renovar" && p.estado === "publicado") {
    await env.DB.prepare("UPDATE publicaciones SET vence = date('now', '+30 day') WHERE id = ?").bind(id).run();
    return json({ ok: true });
  }
  return json({ ok: false, error: "Acción no válida" }, 400);
}
