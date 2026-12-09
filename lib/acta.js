// Acta de visita: datos canónicos y huella SHA-256 (compartido por el panel y la verificación pública).
import { sha256 } from "./comun.js";

export const folioActa = v => "VV-" + String(v.realizada_en || v.creado || "").slice(0, 4) + "-" + String(v.id).padStart(4, "0");

export async function datosActa(db, v) {
  let nombre = v.nombre, domicilio = v.domicilio;
  if (!v.firmado_en) { // antes de firmar se toma del expediente vigente
    if (v.origen === "composta") {
      const c = await db.prepare("SELECT negocio, domicilio, colonia, giro FROM composta WHERE id = ?").bind(v.origen_id).first();
      if (c) { nombre = c.negocio; domicilio = [c.domicilio, c.colonia, "Pabellón de Arteaga, Ags."].filter(Boolean).join(", "); }
    } else {
      const r = await db.prepare("SELECT publico FROM registros WHERE id = ?").bind(v.origen_id).first();
      if (r) { const p = JSON.parse(r.publico); nombre = p.nombre; domicilio = [p.domicilio, p.colonia, p.municipio, "Ags."].filter(Boolean).join(", "); }
    }
  }
  const f = await db.prepare("SELECT id FROM visita_fotos WHERE visita_id = ? ORDER BY id").bind(v.id).all();
  return {
    folio: folioActa(v), id: v.id, origen: v.origen, origen_id: v.origen_id, nombre, domicilio,
    realizada_en: v.realizada_en, resultado: v.resultado, checklist: JSON.parse(v.checklist || "{}"), observaciones: v.observaciones || "",
    atendio: v.atendio || "", caracter_atendio: v.caracter_atendio || "", responsable: v.responsable || "", cargo_responsable: v.cargo_responsable || "",
    lat: v.lat, lon: v.lon, precision_m: v.precision_m, fotos: f.results.map(x => x.id),
    firma_atendio: v.firma_atendio || "", firma_responsable: v.firma_responsable || "", firmado_en: v.firmado_en || ""
  };
}

// La huella cubre todo el contenido del acta, incluidas las firmas (por su propia huella).
export async function huellaActa(a) {
  const base = { ...a, firma_atendio: a.firma_atendio ? await sha256(a.firma_atendio) : "", firma_responsable: a.firma_responsable ? await sha256(a.firma_responsable) : "" };
  return sha256(JSON.stringify(base));
}
