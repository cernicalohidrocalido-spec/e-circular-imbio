/* Acta de visita de verificación: vista imprimible (tamaño carta) compartida por el panel y la página pública. */
(function () {
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  // Fecha y hora de México a partir de "AAAA-MM-DD HH:MM:SS" en UTC.
  function mx(utc) {
    if (!utc) return null;
    const d = new Date(String(utc).replace(" ", "T") + "Z"); d.setUTCHours(d.getUTCHours() - 6);
    return { dia: d.getUTCDate(), mes: MES[d.getUTCMonth()], anio: d.getUTCFullYear(), hora: String(d.getUTCHours()).padStart(2, "0") + ":" + String(d.getUTCMinutes()).padStart(2, "0") };
  }
  const CHECK = {
    composta: {
      programa: "Programa de composta «Tierra Viva» de ECIRCULAR",
      si: [["existe", "El negocio existe y opera en el domicilio"], ["genera", "Genera residuos vegetales (fruta, verdura, flores)"], ["contenedor", "Tiene o acepta un contenedor o tambo para separarlos"],
        ["separa", "Los separa sin plástico, vidrio ni otros residuos"], ["acceso", "Hay acceso para la recolección"], ["distintivo", "Acepta colocar el distintivo a la vista"]],
      textos: [["cantidad", "Cantidad estimada por semana"], ["dia_recoleccion", "Día y hora de recolección acordados"]]
    },
    registro: {
      programa: "Directorio de economía circular ECIRCULAR (reparación, reúso y reciclaje)",
      si: [["existe", "El negocio existe y opera en el domicilio"], ["datos", "El nombre, teléfono y horario registrados son correctos"], ["actividad", "Realiza la actividad declarada (reparación, segunda mano o reciclaje)"],
        ["orden", "El lugar es ordenado, sin quema, tiradero ni escurrimientos"], ["distintivo", "Acepta colocar el distintivo a la vista"]],
      textos: [["materiales", "Servicios o materiales confirmados"]]
    }
  };
  const RES = { cumple: "CUMPLE", observaciones: "CUMPLE CON OBSERVACIONES", no_cumple: "NO CUMPLE", no_localizado: "NO SE LOCALIZÓ EL ESTABLECIMIENTO" };
  const RESP = { si: "Sí", no: "No", na: "N/A" };

  function qr(texto, tam) {
    if (typeof qrcode !== "function") return "";
    const q = qrcode(0, "M"); q.addData(texto); q.make();
    const n = q.getModuleCount(), m = tam / n; let d = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += "M" + (c * m).toFixed(2) + " " + (r * m).toFixed(2) + "h" + m.toFixed(2) + "v" + m.toFixed(2) + "h-" + m.toFixed(2) + "z";
    return '<svg viewBox="0 0 ' + tam + " " + tam + '" width="' + tam + '" height="' + tam + '"><path d="' + d + '" fill="#000"/></svg>';
  }

  const CSS = `
.acta{--az:#002A5C;background:#fff;color:#111;font:10.5pt/1.45 "Segoe UI",Roboto,Arial,sans-serif;max-width:8.5in;margin:0 auto;padding:.55in .6in;box-sizing:border-box;position:relative}
.acta *{box-sizing:border-box}
.acta .enc{display:flex;gap:14px;align-items:center;border-bottom:3px solid var(--az);padding-bottom:10px}
.acta .enc img{width:62px;height:62px;object-fit:contain}
.acta .enc .inst{flex:1}.acta .enc .inst b{display:block;font-size:11pt;color:var(--az)}.acta .enc .inst span{font-size:9pt;color:#444}
.acta .folio{border:2px solid var(--az);border-radius:6px;padding:4px 10px;text-align:center;font-size:8.5pt;color:#444}
.acta .folio b{display:block;font-size:12pt;color:var(--az)}
.acta h1{font-size:14pt;text-align:center;color:var(--az);margin:14px 0 2px;letter-spacing:.5px}
.acta .sub{text-align:center;font-size:9.5pt;color:#444;margin:0 0 10px}
.acta h2{font-size:10.5pt;color:#fff;background:var(--az);padding:3px 8px;margin:12px 0 6px;border-radius:3px;break-after:avoid}
.acta p{margin:4px 0;text-align:justify}
.acta table{width:100%;border-collapse:collapse;font-size:9.5pt}
.acta td,.acta th{border:1px solid #9AA6B5;padding:3px 6px;vertical-align:top;text-align:left}
.acta th{background:#EEF2F7;width:30%;font-weight:600}
.acta td.r{text-align:center;width:60px;font-weight:700}
.acta .res{font-size:12pt;font-weight:800;text-align:center;border:2px solid var(--az);padding:6px;border-radius:6px;margin:6px 0}
.acta .fotos{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.acta .fotos img{width:100%;height:2.3in;object-fit:cover;border:1px solid #9AA6B5}
.acta .firmas{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:18px;break-inside:avoid}
.acta .firma{text-align:center;font-size:9pt}
.acta .firma .img{height:80px;display:flex;align-items:flex-end;justify-content:center;border-bottom:1px solid #111;margin-bottom:4px}
.acta .firma .img img{max-height:78px;max-width:100%}
.acta .firma b{display:block;font-size:9.5pt}
.acta .pie{display:flex;gap:12px;align-items:center;margin-top:16px;border-top:1px solid #9AA6B5;padding-top:8px;font-size:7.5pt;color:#444;break-inside:avoid}
.acta .pie code{font-size:7pt;word-break:break-all}
.acta .marca{position:absolute;top:38%;left:0;right:0;text-align:center;font-size:72pt;font-weight:800;color:rgba(185,28,28,.12);transform:rotate(-24deg);pointer-events:none}
.acta .nota-leg{font-size:8pt;color:#555;margin-top:8px}
@media print{.acta{padding:0;max-width:none}.acta h2{-webkit-print-color-adjust:exact;print-color-adjust:exact}.acta th{-webkit-print-color-adjust:exact;print-color-adjust:exact}}`;

  function html(a, op) {
    op = op || {};
    const ck = CHECK[a.origen] || CHECK.registro, t = mx(a.realizada_en), fe = mx(a.firmado_en);
    const firmado = !!a.firmado_en;
    let h = '<div class="acta">' + (firmado ? "" : '<div class="marca">BORRADOR</div>');
    h += '<div class="enc"><img src="' + (op.logo || "assets/logo_ayuntamiento.jpg") + '" alt=""><div class="inst"><b>H. Ayuntamiento de Pabellón de Arteaga</b><span>Instituto Municipal de Biodiversidad y Protección Ambiental (IMBIO)<br>Programa de economía circular ECIRCULAR</span></div><div class="folio">Folio<b>' + esc(a.folio) + "</b></div></div>";
    h += "<h1>ACTA DE VISITA DE VERIFICACIÓN</h1><p class=\"sub\">" + esc(ck.programa) + "</p>";
    h += "<p>En el municipio de Pabellón de Arteaga, Aguascalientes, siendo las <b>" + esc(t ? t.hora : "—") + "</b> horas del día <b>" + esc(t ? t.dia + " de " + t.mes + " de " + t.anio : "—") + "</b>, " +
      "<b>" + esc(a.responsable || "—") + "</b>" + (a.cargo_responsable ? ", " + esc(a.cargo_responsable) + "," : "") + " personal del IMBIO, se constituyó en el domicilio ubicado en <b>" + esc(a.domicilio || "—") + "</b>, " +
      "correspondiente al establecimiento <b>" + esc(a.nombre) + "</b>, con el objeto de verificar la información proporcionada en su solicitud de incorporación al " + esc(ck.programa) + ". " +
      (a.resultado === "no_localizado" ? "No fue posible localizar el establecimiento o se encontró cerrado." : "La visita fue atendida por <b>" + esc(a.atendio || "—") + "</b>" + (a.caracter_atendio ? ", quien manifestó ser <b>" + esc(a.caracter_atendio) + "</b>" : "") + ", y se hizo constar lo siguiente:") + "</p>";
    h += "<h2>1. Datos de la visita</h2><table>" +
      "<tr><th>Establecimiento</th><td>" + esc(a.nombre) + "</td></tr><tr><th>Domicilio</th><td>" + esc(a.domicilio) + "</td></tr>" +
      "<tr><th>Expediente</th><td>" + (a.origen === "composta" ? "Inscripción a composta #" : "Registro de negocio REG-") + esc(a.origen_id) + "</td></tr>" +
      "<tr><th>Fecha y hora</th><td>" + esc(t ? t.dia + " de " + t.mes + " de " + t.anio + ", " + t.hora + " h" : "—") + "</td></tr>" +
      "<tr><th>Ubicación GPS</th><td>" + (a.lat ? esc(Number(a.lat).toFixed(5) + ", " + Number(a.lon).toFixed(5)) + (a.precision_m ? " (±" + Math.round(a.precision_m) + " m)" : "") : "No registrada") + "</td></tr></table>";
    h += "<h2>2. Lista de verificación</h2><table>" + ck.si.map(([k, l]) => "<tr><td>" + esc(l) + '</td><td class="r">' + esc(RESP[a.checklist[k]] || "—") + "</td></tr>").join("") + "</table>";
    const txt = ck.textos.filter(([k]) => a.checklist[k]);
    if (txt.length) h += '<table style="margin-top:6px">' + txt.map(([k, l]) => "<tr><th>" + esc(l) + "</th><td>" + esc(a.checklist[k]) + "</td></tr>").join("") + "</table>";
    h += "<h2>3. Observaciones</h2><p>" + (a.observaciones ? esc(a.observaciones).replace(/\n/g, "<br>") : "Sin observaciones.") + "</p>";
    h += '<h2>4. Resultado</h2><div class="res">' + esc(RES[a.resultado] || a.resultado) + "</div>";
    if (a.fotos && a.fotos.length) h += "<h2>5. Evidencia fotográfica</h2><div class=\"fotos\">" + a.fotos.map((id, i) => '<img src="' + esc(op.fotoUrl ? op.fotoUrl(id) : "") + '" alt="Fotografía ' + (i + 1) + '">').join("") + "</div>";
    h += "<h2>" + (a.fotos && a.fotos.length ? "6" : "5") + ". Cierre</h2><p>Se da por concluida la presente visita" + (fe ? " a las " + esc(fe.hora) + " horas del día " + esc(fe.dia + " de " + fe.mes + " de " + fe.anio) : "") + ", firmando de conformidad quienes en ella intervinieron. Esta acta documenta una visita de verificación de un programa voluntario; no constituye un acto de inspección ni de sanción.</p>";
    const sinFirma = (a.observaciones || "").match(/Quien atendió no firmó: (.+)$/m);
    h += '<div class="firmas"><div class="firma"><div class="img">' + (a.firma_atendio ? '<img src="' + a.firma_atendio + '" alt="Firma">' : sinFirma ? "<small>No firmó: " + esc(sinFirma[1]) + "</small>" : "") + "</div><b>" + esc(a.atendio || "—") + "</b>" + esc(a.caracter_atendio || "Persona que atendió la visita") + "</div>" +
      '<div class="firma"><div class="img">' + (a.firma_responsable ? '<img src="' + a.firma_responsable + '" alt="Firma">' : "") + "</div><b>" + esc(a.responsable || "—") + "</b>" + esc(a.cargo_responsable || "Personal del IMBIO") + "</div></div>";
    h += '<div class="pie">' + (op.url ? qr(op.url, 84) : "") + "<div>" + (firmado ? "<b>Acta firmada electrónicamente</b> el " + esc(fe.dia + " de " + fe.mes + " de " + fe.anio + ", " + fe.hora + " h") + ". Huella SHA-256 del contenido y las firmas:<br><code>" + esc(op.huella || "") + "</code><br>" : "<b>Borrador sin firmas.</b> ") +
      (op.url ? "Consulta y verifica la integridad de esta acta escaneando el código o en: " + esc(op.url) : "") + '<div class="nota-leg">Firma electrónica simple: trazo autógrafo capturado en pantalla, ligado al contenido mediante la huella SHA-256. Cualquier cambio posterior al contenido hace que la verificación en línea la marque como alterada.</div></div></div>';
    return h + "</div>";
  }

  window.ActaVista = { html, CSS, CHECK };
})();
