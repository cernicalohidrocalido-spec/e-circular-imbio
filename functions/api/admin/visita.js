import { json, claveValida, texto, leerJson } from "../../../lib/comun.js";

const RESULTADOS = ["cumple", "observaciones", "no_cumple", "no_localizado"];
const hoyMx = () => new Date(Date.now() - 6 * 3600000).toISOString().slice(0, 10);
const enAgs = (la, lo) => la > 21 && la < 23 && lo > -103 && lo < -101.5;

// Foto de una visita (el panel la pide con la clave y la muestra como blob).
export async function onRequestGet({ request, env }) {
  if (!claveValida(request, env)) return json({ ok: false, error: "Clave incorrecta" }, 401);
  const u = new URL(request.url), id = parseInt(u.searchParams.get("foto"), 10), v = parseInt(u.searchParams.get("visita"), 10);
  if (v) {
    const r = await env.DB.prepare("SELECT id FROM visita_fotos WHERE visita_id = ? ORDER BY id").bind(v).all();
    return json({ ok: true, fotos: r.results.map(x => x.id) });
  }
  const f = id && await env.DB.prepare("SELECT foto FROM visita_fotos WHERE id = ?").bind(id).first();
  if (!f) return json({ ok: false, error: "No existe" }, 404);
  const m = f.foto.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
  if (!m) return json({ ok: false, error: "Formato" }, 500);
  const bin = Uint8Array.from(atob(m[2]), c => c.charCodeAt(0));
  return new Response(bin, { headers: { "Content-Type": m[1], "Cache-Control": "private, max-age=86400" } });
}

export async function onRequestPost({ request, env }) {
  if (!claveValida(request, env)) return json({ ok: false, error: "Clave incorrecta" }, 401);
  let b;
  try { b = await leerJson(request, 1500000); } catch { return json({ ok: false, error: "La visita es demasiado grande (reduce las fotos)." }, 400); }
  const db = env.DB, a = texto(b.accion, 20), id = parseInt(b.id, 10), hoy = hoyMx();
  const log = (objeto, detalle) => db.prepare("INSERT INTO bitacora (accion, objeto, detalle) VALUES (?, ?, ?)").bind(a + "_visita", objeto, texto(detalle, 400)).run().catch(() => {});
  const origen = ["composta", "registro"].includes(b.origen) ? b.origen : null, oid = parseInt(b.origen_id, 10);

  if (a === "programar") {
    if (!origen || !oid) return json({ ok: false, error: "Falta el negocio" }, 400);
    const fecha = /^\d{4}-\d{2}-\d{2}$/.test(b.fecha) ? b.fecha : null;
    if (!fecha) return json({ ok: false, error: "Indica la fecha de la visita" }, 400);
    if (id) await db.prepare("UPDATE visitas SET fecha = ?, hora = ?, responsable = ?, nota = ? WHERE id = ? AND estado = 'programada'").bind(fecha, texto(b.hora, 20), texto(b.responsable, 80), texto(b.nota, 300), id).run();
    else await db.prepare("INSERT INTO visitas (origen, origen_id, nombre, fecha, hora, responsable, nota) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(origen, oid, texto(b.nombre, 120), fecha, texto(b.hora, 20), texto(b.responsable, 80), texto(b.nota, 300)).run();
    await log(origen + " " + oid, fecha + " " + texto(b.hora, 20) + " " + texto(b.responsable, 80));
    return json({ ok: true });
  }
  if (a === "cancelar") {
    if (!id) return json({ ok: false, error: "Falta la visita" }, 400);
    await db.prepare("UPDATE visitas SET estado = 'cancelada', nota = COALESCE(NULLIF(?, ''), nota) WHERE id = ?").bind(texto(b.nota, 300), id).run();
    await log("visita " + id, b.nota);
    return json({ ok: true });
  }
  if (a === "registrar") {
    const res = texto(b.resultado, 20);
    if (!RESULTADOS.includes(res)) return json({ ok: false, error: "Elige el resultado de la visita" }, 400);
    let vid = id;
    if (!vid) {
      if (!origen || !oid) return json({ ok: false, error: "Falta el negocio" }, 400);
      const r = await db.prepare("INSERT INTO visitas (origen, origen_id, nombre, fecha, responsable) VALUES (?, ?, ?, ?, ?) RETURNING id").bind(origen, oid, texto(b.nombre, 120), hoy, texto(b.responsable, 80)).first();
      vid = r.id;
    }
    const v = await db.prepare("SELECT origen, origen_id FROM visitas WHERE id = ?").bind(vid).first();
    if (!v) return json({ ok: false, error: "No existe la visita" }, 404);
    const ck = {}; if (b.checklist && typeof b.checklist === "object") for (const k in b.checklist) ck[texto(k, 40)] = texto(b.checklist[k], 120);
    const la = parseFloat(b.lat), lo = parseFloat(b.lon), gps = enAgs(la, lo);
    await db.prepare(`UPDATE visitas SET estado = 'realizada', realizada_en = datetime('now'), resultado = ?, checklist = ?, observaciones = ?, atendio = ?,
      responsable = COALESCE(NULLIF(?, ''), responsable), lat = ?, lon = ?, precision_m = ? WHERE id = ?`)
      .bind(res, JSON.stringify(ck), texto(b.observaciones, 1500), texto(b.atendio, 120), texto(b.responsable, 80), gps ? la : null, gps ? lo : null, gps ? (parseFloat(b.precision) || null) : null, vid).run();
    const fotos = Array.isArray(b.fotos) ? b.fotos.slice(0, 4) : [];
    for (const f of fotos) if (typeof f === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(f) && f.length < 420000)
      await db.prepare("INSERT INTO visita_fotos (visita_id, foto) VALUES (?, ?)").bind(vid, f).run();
    // Efectos en el expediente.
    if (res === "cumple" || res === "observaciones") {
      if (v.origen === "registro") await db.prepare("UPDATE registros SET verificado_en = ?, lat = COALESCE(lat, ?), lon = COALESCE(lon, ?) WHERE id = ?").bind(hoy, gps ? la : null, gps ? lo : null, v.origen_id).run();
      if (v.origen === "composta" && ck.dia_recoleccion) await db.prepare("UPDATE composta SET dia_recoleccion = ?, actualizado = datetime('now') WHERE id = ?").bind(ck.dia_recoleccion, v.origen_id).run();
    }
    await log(v.origen + " " + v.origen_id, res + (fotos.length ? " · " + fotos.length + " foto(s)" : "") + (gps ? " · GPS" : ""));
    return json({ ok: true, id: vid });
  }
  return json({ ok: false, error: "Acción no válida" }, 400);
}
