import { json } from "../../lib/comun.js";

// Datos que publica el IMBIO sobre los directorios: lugares verificados, cerrados y negocios nuevos aprobados.
export async function onRequestGet({ env }) {
  const aj = await env.DB.prepare("SELECT lugar, verificado, cerrado, verificado_en FROM ajustes").all();
  const nuevos = await env.DB.prepare("SELECT id, publico, lat, lon, verificado_en FROM registros WHERE estado = 'aprobado' ORDER BY id").all();
  const verificados = {}, cerrados = [];
  for (const r of aj.results) {
    if (r.cerrado) cerrados.push(r.lugar);
    else if (r.verificado) verificados[r.lugar] = r.verificado_en || "";
  }
  const lista = nuevos.results.map(r => ({ id: "REG-" + r.id, ...JSON.parse(r.publico), la: r.lat, lo: r.lon, verificado: r.verificado_en || "" }));
  return json({ verificados, cerrados, nuevos: lista }, 200, { "Cache-Control": "public, max-age=120" });
}
