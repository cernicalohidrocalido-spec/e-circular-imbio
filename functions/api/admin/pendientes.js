import { json, claveValida } from "../../../lib/comun.js";

export async function onRequestGet({ request, env }) {
  if (!claveValida(request, env)) return json({ ok: false, error: "Clave incorrecta" }, 401);
  const rep = await env.DB.prepare("SELECT id, lugar, directorio, nombre, tipo, comentario, creado, estado FROM reportes ORDER BY estado = 'pendiente' DESC, id DESC LIMIT 200").all();
  const reg = await env.DB.prepare("SELECT id, publico, privado, creado, estado, lat, lon FROM registros ORDER BY estado = 'pendiente' DESC, id DESC LIMIT 200").all();
  const aj = await env.DB.prepare("SELECT lugar, verificado, cerrado, verificado_en, nota FROM ajustes ORDER BY actualizado DESC").all();
  const pub = await env.DB.prepare(`SELECT id, segmento, tipo, titulo, descripcion, categoria, cantidad, kg, municipio, colonia, contacto_nombre, contacto_publico, privado, estado, creado, vence
    FROM publicaciones ORDER BY estado = 'pendiente' DESC, id DESC LIMIT 200`).all();
  const com = await env.DB.prepare("SELECT * FROM composta ORDER BY estado = 'pendiente' DESC, id DESC LIMIT 300").all();
  return json({
    ok: true, reportes: rep.results,
    registros: reg.results.map(r => ({ ...r, publico: JSON.parse(r.publico), privado: JSON.parse(r.privado || "{}") })),
    ajustes: aj.results,
    composta: com.results.map(({ ip_hash, ...r }) => r),
    publicaciones: pub.results.map(r => ({ ...r, privado: JSON.parse(r.privado || "{}") }))
  });
}
