import { json, claveValida } from "../../../lib/comun.js";

export async function onRequestGet({ request, env }) {
  if (!claveValida(request, env)) return json({ ok: false, error: "Clave incorrecta" }, 401);
  const db = env.DB;
  const [rep, reg, aj, pub, com, dis, bit, vis] = await db.batch([
    db.prepare("SELECT id, lugar, directorio, nombre, tipo, comentario, creado, estado FROM reportes ORDER BY estado = 'pendiente' DESC, id DESC LIMIT 300"),
    db.prepare("SELECT id, publico, privado, creado, estado, lat, lon, verificado_en, notas FROM registros ORDER BY estado = 'pendiente' DESC, id DESC LIMIT 300"),
    db.prepare("SELECT lugar, verificado, cerrado, verificado_en, nota, actualizado FROM ajustes ORDER BY actualizado DESC"),
    db.prepare(`SELECT id, segmento, tipo, titulo, descripcion, categoria, cantidad, kg, municipio, colonia, contacto_nombre, contacto_publico, privado, estado, creado, vence
      FROM publicaciones ORDER BY estado = 'pendiente' DESC, id DESC LIMIT 300`),
    db.prepare("SELECT * FROM composta ORDER BY estado = 'pendiente' DESC, id DESC LIMIT 500"),
    db.prepare("SELECT * FROM distintivos ORDER BY id DESC LIMIT 500"),
    db.prepare("SELECT * FROM bitacora ORDER BY id DESC LIMIT 100"),
    db.prepare("SELECT v.*, (SELECT COUNT(*) FROM visita_fotos f WHERE f.visita_id = v.id) AS fotos FROM visitas v ORDER BY v.estado = 'programada' DESC, COALESCE(v.realizada_en, v.fecha) DESC LIMIT 500")
  ]);
  return json({
    ok: true, reportes: rep.results,
    registros: reg.results.map(r => ({ ...r, publico: JSON.parse(r.publico), privado: JSON.parse(r.privado || "{}") })),
    ajustes: aj.results,
    composta: com.results.map(({ ip_hash, ...r }) => r),
    publicaciones: pub.results.map(r => ({ ...r, privado: JSON.parse(r.privado || "{}") })),
    distintivos: dis.results,
    bitacora: bit.results,
    visitas: vis.results.map(v => ({ ...v, checklist: JSON.parse(v.checklist || "{}") }))
  });
}
