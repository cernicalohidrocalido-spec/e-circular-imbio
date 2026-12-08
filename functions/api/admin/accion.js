import { json, claveValida, texto, leerJson } from "../../../lib/comun.js";

export async function onRequestPost({ request, env }) {
  if (!claveValida(request, env)) return json({ ok: false, error: "Clave incorrecta" }, 401);
  let b;
  try { b = await leerJson(request, 8000); } catch { return json({ ok: false, error: "Solicitud inválida" }, 400); }
  const a = texto(b.accion, 30), lugar = texto(b.lugar, 80), id = parseInt(b.id, 10), hoy = new Date(Date.now() - 6 * 3600000).toISOString().slice(0, 10); // fecha de México (UTC-6)
  const db = env.DB;
  const ajuste = (ver, cer) => db.prepare(`INSERT INTO ajustes (lugar, verificado, cerrado, verificado_en, nota, actualizado) VALUES (?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(lugar) DO UPDATE SET verificado = excluded.verificado, cerrado = excluded.cerrado,
      verificado_en = COALESCE(excluded.verificado_en, ajustes.verificado_en), nota = excluded.nota, actualizado = excluded.actualizado`)
    .bind(lugar, ver, cer, ver ? hoy : null, texto(b.nota, 300)).run();
  switch (a) {
    case "verificar": if (!lugar) break; await ajuste(1, 0); return json({ ok: true });
    case "quitar_verificado": if (!lugar) break; await ajuste(0, 0); return json({ ok: true });
    case "cerrar": if (!lugar) break; await ajuste(0, 1); return json({ ok: true });
    case "reabrir": if (!lugar) break; await ajuste(0, 0); return json({ ok: true });
    case "atender_reporte": if (!id) break; await db.prepare("UPDATE reportes SET estado = 'atendido' WHERE id = ?").bind(id).run(); return json({ ok: true });
    case "aprobar_registro": {
      if (!id) break;
      const la = parseFloat(b.lat), lo = parseFloat(b.lon);
      const ok = la > 21 && la < 23 && lo > -103 && lo < -101.5;
      await db.prepare("UPDATE registros SET estado = 'aprobado', lat = ?, lon = ?, verificado_en = ? WHERE id = ?")
        .bind(ok ? la : null, ok ? lo : null, b.verificado ? hoy : null, id).run();
      return json({ ok: true });
    }
    case "aprobar_pub": if (!id) break;
      await db.prepare("UPDATE publicaciones SET estado = 'publicado', publicado_en = datetime('now'), vence = date('now', '+30 day') WHERE id = ? AND estado = 'pendiente'").bind(id).run();
      return json({ ok: true });
    case "descartar_pub": if (!id) break; await db.prepare("UPDATE publicaciones SET estado = 'descartado', cerrado_en = datetime('now') WHERE id = ?").bind(id).run(); return json({ ok: true });
    case "entregado_pub": if (!id) break; await db.prepare("UPDATE publicaciones SET estado = 'entregado', cerrado_en = datetime('now') WHERE id = ?").bind(id).run(); return json({ ok: true });
    case "aprobar_composta": if (!id) break; await db.prepare("UPDATE composta SET estado = 'aprobado', aprobado_en = ? WHERE id = ?").bind(hoy, id).run(); return json({ ok: true });
    case "baja_composta": if (!id) break; await db.prepare("UPDATE composta SET estado = 'baja' WHERE id = ?").bind(id).run(); return json({ ok: true });
    case "descartar_registro": if (!id) break; await db.prepare("UPDATE registros SET estado = 'descartado' WHERE id = ?").bind(id).run(); return json({ ok: true });
  }
  return json({ ok: false, error: "Acción no válida" }, 400);
}
