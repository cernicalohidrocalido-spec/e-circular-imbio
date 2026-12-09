import { json, claveValida, texto, leerJson } from "../../../lib/comun.js";

// Tipos de distintivo y prefijo del folio.
export const DISTINTIVOS = { tierra_viva: "TV", repara: "AR", segunda_vida: "SV", reciclaje: "PR" };
const ESTADOS_COMPOSTA = ["pendiente", "aprobado", "pausado", "baja", "duplicado"];
const CAMPOS_COMPOSTA = { negocio: 120, giro: 20, domicilio: 200, colonia: 100, telefono: 30, contacto: 120, correo: 120, modalidad: 20, kg_semana: 40, dia_recoleccion: 80, notas: 1000 };
const CAMPOS_REGISTRO = { nombre: 120, descripcion: 400, domicilio: 200, colonia: 100, municipio: 60, telefono: 30, whatsapp: 30, horario: 120, materiales: 200, web: 200 };

export async function onRequestPost({ request, env }) {
  if (!claveValida(request, env)) return json({ ok: false, error: "Clave incorrecta" }, 401);
  let b;
  try { b = await leerJson(request, 12000); } catch { return json({ ok: false, error: "Solicitud inválida" }, 400); }
  const a = texto(b.accion, 30), lugar = texto(b.lugar, 80), id = parseInt(b.id, 10), hoy = new Date(Date.now() - 6 * 3600000).toISOString().slice(0, 10); // fecha de México (UTC-6)
  const db = env.DB;
  const log = (objeto, detalle) => db.prepare("INSERT INTO bitacora (accion, objeto, detalle) VALUES (?, ?, ?)").bind(a, objeto, texto(detalle, 400)).run().catch(() => {});
  const ajuste = (ver, cer) => db.prepare(`INSERT INTO ajustes (lugar, verificado, cerrado, verificado_en, nota, actualizado) VALUES (?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(lugar) DO UPDATE SET verificado = excluded.verificado, cerrado = excluded.cerrado,
      verificado_en = COALESCE(excluded.verificado_en, ajustes.verificado_en), nota = excluded.nota, actualizado = excluded.actualizado`)
    .bind(lugar, ver, cer, ver ? hoy : null, texto(b.nota, 300)).run();
  const listo = async (objeto, detalle, extra = {}) => { await log(objeto, detalle); return json({ ok: true, ...extra }); };
  switch (a) {
    case "verificar": if (!lugar) break; await ajuste(1, 0); return listo(lugar, b.nota);
    case "quitar_verificado": if (!lugar) break; await ajuste(0, 0); return listo(lugar, b.nota);
    case "cerrar": if (!lugar) break; await ajuste(0, 1); return listo(lugar, b.nota);
    case "reabrir": if (!lugar) break; await ajuste(0, 0); return listo(lugar, b.nota);
    case "atender_reporte": if (!id) break; await db.prepare("UPDATE reportes SET estado = 'atendido' WHERE id = ?").bind(id).run(); return listo("reporte " + id);
    case "aprobar_registro": {
      if (!id) break;
      const la = parseFloat(b.lat), lo = parseFloat(b.lon);
      const ok = la > 21 && la < 23 && lo > -103 && lo < -101.5;
      await db.prepare("UPDATE registros SET estado = 'aprobado', lat = ?, lon = ?, verificado_en = ? WHERE id = ?")
        .bind(ok ? la : null, ok ? lo : null, b.verificado ? hoy : null, id).run();
      return listo("REG-" + id, ok ? "con ubicación" : "sin ubicación");
    }
    case "ubicar_registro": {
      if (!id) break;
      const la = parseFloat(b.lat), lo = parseFloat(b.lon);
      if (!(la > 21 && la < 23 && lo > -103 && lo < -101.5)) return json({ ok: false, error: "La ubicación no está en Aguascalientes." }, 400);
      await db.prepare("UPDATE registros SET lat = ?, lon = ? WHERE id = ?").bind(la, lo, id).run();
      return listo("REG-" + id, la + "," + lo);
    }
    case "retirar_registro": if (!id) break; await db.prepare("UPDATE registros SET estado = 'retirado' WHERE id = ?").bind(id).run(); return listo("REG-" + id, b.nota);
    case "reactivar_registro": if (!id) break; await db.prepare("UPDATE registros SET estado = 'aprobado' WHERE id = ?").bind(id).run(); return listo("REG-" + id);
    case "editar_registro": {
      if (!id) break;
      const r = await db.prepare("SELECT publico FROM registros WHERE id = ?").bind(id).first();
      if (!r) return json({ ok: false, error: "No existe" }, 404);
      const p = JSON.parse(r.publico), c = b.campos || {}, cambios = [];
      for (const k in CAMPOS_REGISTRO) if (k in c) { const v = texto(c[k], CAMPOS_REGISTRO[k]); if (v !== (p[k] || "")) { p[k] = v; cambios.push(k); } }
      if (!p.nombre || !p.domicilio) return json({ ok: false, error: "El nombre y el domicilio no pueden quedar vacíos." }, 400);
      if (!cambios.length) return json({ ok: true });
      await db.prepare("UPDATE registros SET publico = ? WHERE id = ?").bind(JSON.stringify(p), id).run();
      return listo("REG-" + id, cambios.join(", "));
    }
    case "nota_registro": if (!id) break; await db.prepare("UPDATE registros SET notas = ? WHERE id = ?").bind(texto(b.notas, 1000), id).run(); return listo("REG-" + id, "nota");
    case "aprobar_pub": if (!id) break;
      await db.prepare("UPDATE publicaciones SET estado = 'publicado', publicado_en = datetime('now'), vence = date('now', '+30 day') WHERE id = ? AND estado = 'pendiente'").bind(id).run();
      return listo("pub " + id);
    case "extender_pub": if (!id) break;
      await db.prepare("UPDATE publicaciones SET vence = date(MAX(COALESCE(vence, date('now')), date('now')), '+30 day') WHERE id = ? AND estado = 'publicado'").bind(id).run();
      return listo("pub " + id, "+30 días");
    case "descartar_pub": if (!id) break; await db.prepare("UPDATE publicaciones SET estado = 'descartado', cerrado_en = datetime('now') WHERE id = ?").bind(id).run(); return listo("pub " + id);
    case "entregado_pub": if (!id) break; await db.prepare("UPDATE publicaciones SET estado = 'entregado', cerrado_en = datetime('now') WHERE id = ?").bind(id).run(); return listo("pub " + id);
    case "aprobar_composta": if (!id) break; await db.prepare("UPDATE composta SET estado = 'aprobado', aprobado_en = COALESCE(aprobado_en, ?), actualizado = datetime('now') WHERE id = ?").bind(hoy, id).run(); return listo("composta " + id);
    case "baja_composta": if (!id) break; await db.prepare("UPDATE composta SET estado = 'baja', actualizado = datetime('now') WHERE id = ?").bind(id).run(); return listo("composta " + id);
    case "estado_composta": {
      const e = texto(b.estado, 20);
      if (!id || !ESTADOS_COMPOSTA.includes(e)) break;
      await db.prepare("UPDATE composta SET estado = ?, aprobado_en = CASE WHEN ? = 'aprobado' THEN COALESCE(aprobado_en, ?) ELSE aprobado_en END, actualizado = datetime('now') WHERE id = ?").bind(e, e, hoy, id).run();
      return listo("composta " + id, e + (b.nota ? " · " + b.nota : ""));
    }
    case "editar_composta": {
      if (!id) break;
      const c = b.campos || {}, sets = [], vals = [], cambios = [];
      const ant = await db.prepare("SELECT * FROM composta WHERE id = ?").bind(id).first();
      if (!ant) return json({ ok: false, error: "No existe" }, 404);
      for (const k in CAMPOS_COMPOSTA) if (k in c) { const v = texto(c[k], CAMPOS_COMPOSTA[k]); if (v !== (ant[k] || "")) { sets.push(k + " = ?"); vals.push(v); cambios.push(k); } }
      if (!sets.length) return json({ ok: true });
      if ("negocio" in c && !texto(c.negocio, 120)) return json({ ok: false, error: "El nombre del negocio no puede quedar vacío." }, 400);
      await db.prepare("UPDATE composta SET " + sets.join(", ") + ", actualizado = datetime('now') WHERE id = ?").bind(...vals, id).run();
      return listo("composta " + id, cambios.join(", "));
    }
    case "descartar_registro": if (!id) break; await db.prepare("UPDATE registros SET estado = 'descartado' WHERE id = ?").bind(id).run(); return listo("REG-" + id);
    case "emitir_distintivo": {
      const tipo = texto(b.tipo, 20), pre = DISTINTIVOS[tipo], nombre = texto(b.nombre, 120);
      if (!pre || !nombre) return json({ ok: false, error: "Falta el tipo o el nombre del distintivo." }, 400);
      const meses = Math.min(Math.max(parseInt(b.meses, 10) || 12, 1), 36);
      const anio = hoy.slice(0, 4), base = pre + "-" + anio + "-";
      const origen = ["composta", "registro"].includes(b.origen) ? b.origen : "manual", oid = parseInt(b.origen_id, 10) || null;
      for (let intento = 0; intento < 3; intento++) {
        const u = await db.prepare("SELECT folio FROM distintivos WHERE folio LIKE ? ORDER BY folio DESC LIMIT 1").bind(base + "%").first();
        const n = (u ? parseInt(u.folio.slice(base.length), 10) : 0) + 1 + intento;
        const folio = base + String(n).padStart(3, "0");
        try {
          await db.prepare(`INSERT INTO distintivos (folio, tipo, nombre, lema, colonia, municipio, origen, origen_id, emitido, vence, nota)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, date(?, '+' || ? || ' month'), ?)`)
            .bind(folio, tipo, nombre, texto(b.lema, 140), texto(b.colonia, 100), texto(b.municipio, 60) || "Pabellón de Arteaga", origen, oid, hoy, hoy, meses, texto(b.nota, 300)).run();
          return listo(folio, nombre, { folio });
        } catch (e) { if (!String(e).includes("UNIQUE")) throw e; }
      }
      return json({ ok: false, error: "No se pudo asignar el folio; intenta de nuevo." }, 500);
    }
    case "editar_distintivo": {
      if (!id) break;
      const nombre = texto(b.nombre, 120);
      if (!nombre) return json({ ok: false, error: "El nombre no puede quedar vacío." }, 400);
      await db.prepare("UPDATE distintivos SET nombre = ?, lema = ?, colonia = ?, nota = ? WHERE id = ?").bind(nombre, texto(b.lema, 140), texto(b.colonia, 100), texto(b.nota, 300), id).run();
      return listo("distintivo " + id, nombre);
    }
    case "revocar_distintivo": if (!id) break; await db.prepare("UPDATE distintivos SET estado = 'revocado', nota = COALESCE(?, nota) WHERE id = ?").bind(texto(b.nota, 300) || null, id).run(); return listo("distintivo " + id, b.nota);
    case "reactivar_distintivo": if (!id) break; await db.prepare("UPDATE distintivos SET estado = 'vigente' WHERE id = ?").bind(id).run(); return listo("distintivo " + id);
    case "renovar_distintivo": if (!id) break;
      await db.prepare("UPDATE distintivos SET estado = 'vigente', vence = date(MAX(COALESCE(vence, ?), ?), '+12 month') WHERE id = ?").bind(hoy, hoy, id).run();
      return listo("distintivo " + id, "+12 meses");
  }
  return json({ ok: false, error: "Acción no válida" }, 400);
}
