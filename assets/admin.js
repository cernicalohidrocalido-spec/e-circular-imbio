/* Panel de administración de ECIRCULAR. */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");
  const digitos = s => String(s || "").replace(/\D/g, "").slice(-10);
  let clave = "", D = null, logo = "";
  try { clave = sessionStorage.getItem("eci-clave") || ""; } catch (e) {}
  const est = { tab: "resumen", filtro: {}, q: "" };
  try { const h = location.hash.slice(1); if (h) est.tab = h; } catch (e) {}

  const GIRO = { fruteria: "Frutería", floreria: "Florería", tienda: "Tienda", mercado: "Mercado", restaurante: "Restaurante", otro: "Otro" };
  const TIPO_REP = { cerrado: "Ya cerró", datos: "Datos incorrectos", abierto: "Sigue abierto", otro: "Otro" };
  const ET_PUB = { regalo: "Regalo", intercambio: "Intercambio", busco: "Busco", ofrezco: "Ofrezco" };
  const EST_TXT = { pendiente: "Pendiente", aprobado: "Activo", publicado: "Publicado", pausado: "Pausado", baja: "Baja", descartado: "Descartado", duplicado: "Duplicado", retirado: "Retirado", atendido: "Atendido", entregado: "Entregado", vigente: "Vigente", revocado: "Revocado", vencido: "Vencido", programada: "Programada", realizada: "Realizada", cancelada: "Cancelada", cumple: "Cumple", observaciones: "Con observaciones", no_cumple: "No cumple", no_localizado: "No localizado", atrasada: "Atrasada" };
  const DIST_TXT = { tierra_viva: "🌱 Tierra Viva", repara: "🔧 Aquí se Repara", segunda_vida: "🔄 Segunda Vida", reciclaje: "♻️ Punto de Reciclaje" };
  const tipoPorCategoria = c => c === "segunda" ? "segunda_vida" : (c === "reciclaje" || c === "acopio") ? "reciclaje" : "repara";
  const hoy = () => new Date(Date.now() - 6 * 3600000).toISOString().slice(0, 10);

  function toast(t, error) { const el = $("toast"); el.textContent = t; el.className = "ver" + (error ? " error" : ""); clearTimeout(toast.t); toast.t = setTimeout(() => el.className = "", error ? 5000 : 2600); }

  async function api(path, body) {
    const r = await fetch(path, { method: body ? "POST" : "GET", headers: { "Authorization": "Bearer " + clave, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({ ok: false, error: "Respuesta inválida" }));
    if (r.status === 401) { salir(); throw new Error("Clave incorrecta"); }
    if (!j.ok) throw new Error(j.error || "Error");
    return j;
  }
  const accion = (a, datos) => api("/api/admin/accion", { accion: a, ...datos });

  function salir() { clave = ""; try { sessionStorage.removeItem("eci-clave"); } catch (e) {} $("panel").hidden = true; $("acciones").hidden = true; $("login").hidden = false; }

  async function cargar() {
    D = await api("/api/admin/pendientes");
    const h = hoy();
    D.distintivos.forEach(d => { d.situacion = d.estado === "revocado" ? "revocado" : (d.vence && d.vence < h) ? "vencido" : "vigente"; });
    marcarDuplicados();
    $("login").hidden = true; $("panel").hidden = false; $("acciones").hidden = false;
    $("actualizado").textContent = "Actualizado " + new Date().toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
    render();
  }

  // Posibles duplicados: mismo teléfono o nombre casi igual.
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 3) return 9;
    const m = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) { let p = m[0]; m[0] = i; for (let j = 1; j <= b.length; j++) { const t = m[j]; m[j] = Math.min(m[j] + 1, m[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } }
    return m[b.length];
  }
  function parecidos(lista, nombreDe, telDe) {
    const vivos = lista.filter(x => !["baja", "descartado", "duplicado"].includes(x.estado));
    vivos.forEach(x => {
      x._dup = [];
      const n = norm(nombreDe(x)), t = digitos(telDe(x));
      vivos.forEach(y => {
        if (y === x) return;
        const n2 = norm(nombreDe(y)), t2 = digitos(telDe(y));
        const mismoTel = t && t.length >= 8 && t === t2;
        const mismoNom = n && n2 && (n === n2 || (n.length > 5 && lev(n, n2) <= 2));
        if (mismoTel || mismoNom) x._dup.push({ id: y.id, porque: [mismoTel && "mismo teléfono", mismoNom && "nombre casi igual"].filter(Boolean).join(" y ") });
      });
    });
  }
  function marcarDuplicados() {
    parecidos(D.composta, c => c.negocio, c => c.telefono);
    parecidos(D.registros, r => r.publico.nombre, r => r.publico.telefono || r.publico.whatsapp);
  }

  // Enlaces de contacto.
  function contacto(tel, wa, mensaje, mapa) {
    const t = digitos(tel), w = digitos(wa || tel);
    let h = "";
    if (t.length === 10) h += '<a class="btn" href="tel:+52' + t + '">📞 Llamar</a>';
    if (w.length === 10) h += '<a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/52' + w + "?text=" + encodeURIComponent(mensaje || "") + '">💬 WhatsApp</a>';
    if (mapa) h += '<a class="btn" target="_blank" rel="noopener" href="' + mapa + '">📍 Mapa</a>';
    return h;
  }
  const mapaDir = (dir, col, mun) => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent([dir, col, mun || "Pabellón de Arteaga", "Aguascalientes"].filter(Boolean).join(", "));
  const tag = e => '<span class="tag ' + esc(e) + '">' + esc(EST_TXT[e] || e) + "</span>";
  const distDe = (origen, id) => D.distintivos.filter(d => d.origen === origen && d.origen_id === id);
  const chipsDist = (origen, id) => distDe(origen, id).map(d => '<span class="tag folio" data-ver-dist="' + d.id + '" title="Ver distintivo">🏅 ' + esc(d.folio) + (d.situacion !== "vigente" ? " · " + esc(EST_TXT[d.situacion]) : "") + "</span>").join(" ");

  // Visitas de verificación ligadas a un expediente.
  const visitasDe = (origen, id) => D.visitas.filter(v => v.origen === origen && v.origen_id === id && v.estado !== "cancelada");
  function chipVisita(origen, id) {
    const l = visitasDe(origen, id); if (!l.length) return "";
    const prog = l.find(v => v.estado === "programada"), hecha = l.find(v => v.estado === "realizada");
    let h = "";
    if (prog) h += '<span class="tag ' + (prog.fecha < hoy() ? "atrasada" : "visita") + '" data-tab-ir="visitas">📅 Visita ' + esc(Distintivo.fecha(prog.fecha)) + (prog.hora ? " " + esc(prog.hora) : "") + (prog.responsable ? " · " + esc(prog.responsable) : "") + "</span> ";
    if (hecha) h += '<span class="tag ' + esc(hecha.resultado) + '" data-visita-ver="' + hecha.id + '" title="Ver visita">📋 Visitado ' + esc(Distintivo.fecha(hecha.realizada_en)) + " · " + esc(EST_TXT[hecha.resultado]) + "</span>";
    return h;
  }
  function botonesVisita(origen, id) {
    const prog = visitasDe(origen, id).find(v => v.estado === "programada");
    return (prog ? "" : '<button data-visita-prog="' + origen + '" data-id="' + id + '">📅 Programar visita</button>') + '<button data-visita-reg="' + origen + '" data-id="' + id + '"' + (prog ? ' data-vid="' + prog.id + '"' : "") + '>📋 Registrar visita</button>';
  }

  // ---------- Pestañas ----------
  const pendientes = () => ({
    composta: D.composta.filter(c => c.estado === "pendiente").length,
    negocios: D.registros.filter(r => r.estado === "pendiente").length,
    bolsa: D.publicaciones.filter(p => p.estado === "pendiente").length,
    reportes: D.reportes.filter(r => r.estado === "pendiente").length,
    distintivos: D.distintivos.filter(d => d.situacion === "vigente" && d.vence && d.vence <= sumarDias(hoy(), 30)).length,
    visitas: D.visitas.filter(v => v.estado === "programada" && v.fecha <= hoy()).length
  });
  function sumarDias(f, n) { const d = new Date(f + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  const TABS = [["resumen", "Resumen"], ["composta", "🌱 Composta"], ["negocios", "🏪 Negocios"], ["bolsa", "🔁 Bolsa"], ["reportes", "⚑ Reportes"], ["visitas", "📋 Visitas"], ["distintivos", "🏅 Distintivos"], ["lugares", "✔ Lugares"], ["bitacora", "Bitácora"]];
  const FILTROS = {
    composta: [["pendiente", "Pendientes"], ["aprobado", "Activos"], ["pausado", "Pausados"], ["baja", "Baja y duplicados"], ["", "Todos"]],
    negocios: [["pendiente", "Pendientes"], ["aprobado", "Publicados"], ["retirado", "Retirados y descartados"], ["", "Todos"]],
    bolsa: [["pendiente", "Pendientes"], ["publicado", "Publicadas"], ["cerrado", "Cerradas"], ["", "Todas"]],
    reportes: [["pendiente", "Pendientes"], ["atendido", "Atendidos"], ["", "Todos"]],
    visitas: [["programada", "Agenda"], ["hoy", "Hoy y atrasadas"], ["realizada", "Realizadas"], ["", "Todas"]],
    distintivos: [["vigente", "Vigentes"], ["porvencer", "Por vencer (30 días)"], ["inactivo", "Revocados y vencidos"], ["", "Todos"]]
  };
  const FILTRO_INICIAL = { composta: "", negocios: "", bolsa: "", reportes: "", distintivos: "", visitas: "programada" };

  function render() {
    const p = pendientes();
    $("pestanas").innerHTML = TABS.map(([k, t]) => '<button type="button" data-tab="' + k + '" aria-current="' + (est.tab === k) + '">' + t + (p[k] ? '<span class="n">' + p[k] + "</span>" : "") + "</button>").join("");
    const f = FILTROS[est.tab];
    $("herramientas").hidden = !f && est.tab !== "bitacora" && est.tab !== "lugares";
    if (f && !(est.tab in est.filtro)) est.filtro[est.tab] = (p[est.tab] && f[0][0]) || FILTRO_INICIAL[est.tab];
    $("filtros").innerHTML = f ? f.map(([v, t]) => '<button type="button" data-filtro="' + v + '" aria-pressed="' + (est.filtro[est.tab] === v) + '">' + t + "</button>").join("") : "";
    const v = VISTAS[est.tab] || VISTAS.resumen;
    $("vista").innerHTML = v();
  }

  const coincide = txt => !est.q || norm(txt).includes(norm(est.q)) || digitos(est.q).length >= 4 && digitos(txt).includes(digitos(est.q));
  const filtroDe = (estado, grupos) => { const f = est.filtro[est.tab]; if (!f) return true; return (grupos[f] || [f]).includes(estado); };
  const vacio = t => '<p class="vacio">' + t + "</p>";

  const VISTAS = {
    resumen() {
      const p = pendientes();
      const n = (k, e) => D[k].filter(x => x.estado === e).length;
      const tarj = [
        ["composta", "Composta pendientes", p.composta, 1], ["negocios", "Negocios pendientes", p.negocios, 1], ["bolsa", "Bolsa pendientes", p.bolsa, 1], ["reportes", "Reportes pendientes", p.reportes, 1],
        ["composta", "Negocios Tierra Viva activos", n("composta", "aprobado")], ["negocios", "Negocios publicados", n("registros", "aprobado")],
        ["bolsa", "Publicaciones activas", n("publicaciones", "publicado")], ["distintivos", "Distintivos vigentes", D.distintivos.filter(d => d.situacion === "vigente").length]
      ];
      let h = '<div class="tarjetas">' + tarj.map(([k, t, v, pend]) => '<button type="button" data-tab="' + k + '" class="' + (pend && v ? "pend" : "") + '"><b>' + v + "</b>" + t + "</button>").join("") + "</div>";
      const lista = [];
      D.composta.filter(c => c.estado === "pendiente").forEach(c => lista.push(["composta", "🌱 " + c.negocio, "Inscripción a composta · " + c.creado.slice(0, 10) + (c._dup && c._dup.length ? " · ⚠ posible duplicado" : "")]));
      D.registros.filter(r => r.estado === "pendiente").forEach(r => lista.push(["negocios", "🏪 " + r.publico.nombre, "Registro de negocio · " + r.creado.slice(0, 10)]));
      D.publicaciones.filter(x => x.estado === "pendiente").forEach(x => lista.push(["bolsa", "🔁 " + x.titulo, "Publicación de la bolsa · " + x.creado.slice(0, 10)]));
      D.reportes.filter(x => x.estado === "pendiente").forEach(x => lista.push(["reportes", "⚑ " + (TIPO_REP[x.tipo] || x.tipo) + " · " + x.nombre, "Reporte ciudadano · " + x.creado.slice(0, 10)]));
      D.visitas.filter(v => v.estado === "programada" && v.fecha <= hoy()).forEach(v => lista.push(["visitas", "📋 Visita a " + v.nombre, (v.fecha < hoy() ? "Atrasada · era el " : "Hoy · ") + Distintivo.fecha(v.fecha) + (v.hora ? " " + v.hora : "") + (v.responsable ? " · " + v.responsable : "")]));
      const sinDist = D.composta.filter(c => c.estado === "aprobado" && !distDe("composta", c.id).length);
      sinDist.forEach(c => lista.push(["composta", "🏅 " + c.negocio, "Activo sin distintivo emitido"]));
      h += "<h2>Por atender (" + lista.length + ")</h2>" + (lista.length ? lista.map(([k, t, s]) => '<div class="lista-linea"><div><b>' + esc(t) + "</b><br><small>" + esc(s) + '</small></div><button type="button" data-tab="' + k + '">Abrir</button></div>').join("") : vacio("Todo al día. 🎉"));
      const pv = D.distintivos.filter(d => d.situacion === "vigente" && d.vence && d.vence <= sumarDias(hoy(), 30));
      if (pv.length) h += "<h2>Distintivos por vencer</h2>" + pv.map(d => '<div class="lista-linea"><div><b>' + esc(d.folio) + " · " + esc(d.nombre) + "</b><br><small>Vence " + esc(Distintivo.fecha(d.vence)) + '</small></div><button type="button" data-dist="renovar_distintivo" data-id="' + d.id + '">Renovar 12 meses</button></div>').join("");
      return h;
    },

    composta() {
      const l = D.composta.filter(c => filtroDe(c.estado, { baja: ["baja", "duplicado"] }) && coincide([c.negocio, c.contacto, c.telefono, c.domicilio, c.colonia, c.notas, "#" + c.id].join(" ")));
      return '<div class="fila"><small>Al aprobar se abre el editor del distintivo 🌱 Negocio Tierra Viva.</small></div>' + (l.length ? l.map(c => {
        const msg = "Hola" + (c.contacto ? " " + c.contacto.split(" ")[0] : "") + ", le saludamos del IMBIO de Pabellón de Arteaga. Recibimos la inscripción de " + c.negocio + " al programa de composta Tierra Viva. ¿Podemos acordar el día y la hora de recolección?";
        const dup = c._dup && c._dup.length ? '<div class="dup">⚠ Posible duplicado de ' + c._dup.map(d => "<b>#" + d.id + "</b> (" + esc(d.porque) + ")").join(", ") + '. <button type="button" data-cmp-estado="duplicado" data-id="' + c.id + '">Marcar este como duplicado</button></div>' : "";
        const botones = {
          pendiente: '<button class="si" data-cmp="aprobar" data-id="' + c.id + '">✔ Aprobar y emitir distintivo</button><button class="no" data-cmp-estado="baja" data-id="' + c.id + '">Descartar</button>',
          aprobado: '<button data-cmp-estado="pausado" data-id="' + c.id + '">⏸ Pausar</button><button class="no" data-cmp-estado="baja" data-id="' + c.id + '">Dar de baja</button>',
          pausado: '<button class="si" data-cmp-estado="aprobado" data-id="' + c.id + '">▶ Reactivar</button><button class="no" data-cmp-estado="baja" data-id="' + c.id + '">Dar de baja</button>',
          baja: '<button data-cmp-estado="pendiente" data-id="' + c.id + '">↺ Regresar a pendiente</button>',
          duplicado: '<button data-cmp-estado="pendiente" data-id="' + c.id + '">↺ No es duplicado</button>'
        }[c.estado] || "";
        return '<div class="caja' + (["baja", "duplicado"].includes(c.estado) ? " hecho" : "") + (c._dup && c._dup.length && c.estado === "pendiente" ? " alerta" : "") + '"><div class="titulo"><b>' + esc(c.negocio) + "</b>" + tag(c.estado) + " " + chipsDist("composta", c.id) + " " + chipVisita("composta", c.id) + " <small>#" + c.id + " · " + esc(GIRO[c.giro] || c.giro) + " · inscrito " + esc(c.creado.slice(0, 10)) + (c.aprobado_en ? " · activo desde " + esc(c.aprobado_en) : "") + "</small></div>" +
          esc(c.domicilio) + (c.colonia ? ", " + esc(c.colonia) : "") +
          '<div class="priv">👤 ' + esc(c.contacto || "Sin contacto") + " · 📞 " + esc(c.telefono) + (c.correo ? " · ✉ " + esc(c.correo) : "") + "<br>" + (c.modalidad === "entrega" ? "🚶 Lo lleva a Chaneques" : "🚚 Recolección") + (c.kg_semana ? " · " + esc(c.kg_semana) + " por semana" : "") + (c.dia_recoleccion ? " · 📅 <b>" + esc(c.dia_recoleccion) + "</b>" : "") + (c.comentarios ? "<br><small>Comentario del negocio: " + esc(c.comentarios) + "</small>" : "") + "</div>" +
          (c.notas ? '<div class="nota">' + esc(c.notas) + "</div>" : "") + dup +
          '<div class="fila">' + botones + contacto(c.telefono, null, msg, mapaDir(c.domicilio, c.colonia)) +
          (["pendiente", "aprobado", "pausado"].includes(c.estado) ? botonesVisita("composta", c.id) : "") + '<button data-editar="composta" data-id="' + c.id + '">✎ Editar / notas</button>' + (c.estado === "aprobado" || c.estado === "pausado" ? '<button data-nuevo-dist="composta" data-id="' + c.id + '">🏅 Distintivo</button>' : "") + "</div></div>";
      }).join("") : vacio("No hay inscripciones con este filtro."));
    },

    negocios() {
      const l = D.registros.filter(r => filtroDe(r.estado, { retirado: ["retirado", "descartado"] }) && coincide([r.publico.nombre, r.publico.telefono, r.publico.colonia, r.publico.domicilio, r.privado.contacto, r.notas, "REG-" + r.id].join(" ")));
      return l.length ? l.map(r => {
        const p = r.publico, q = r.privado || {};
        const msg = "Hola" + (q.contacto ? " " + q.contacto.split(" ")[0] : "") + ", le saludamos del IMBIO de Pabellón de Arteaga sobre el registro de " + p.nombre + " en el directorio de economía circular ECIRCULAR.";
        const mapa = r.lat ? "https://www.google.com/maps?q=" + r.lat + "," + r.lon : mapaDir(p.domicilio, p.colonia, p.municipio);
        const dup = r._dup && r._dup.length ? '<div class="dup">⚠ Posible duplicado de ' + r._dup.map(d => "<b>REG-" + d.id + "</b> (" + esc(d.porque) + ")").join(", ") + "</div>" : "";
        let acc = "";
        if (r.estado === "pendiente") acc = '<div class="fila"><input class="coords" data-id="' + r.id + '" placeholder="Ubicación: 22.1489, -102.2761 o enlace de Google Maps" style="flex:1;min-width:240px;width:auto">' +
          '<label><input type="checkbox" class="ver" data-id="' + r.id + '" style="width:auto"> Verificado (se visitó)</label></div><div class="fila"><button class="si" data-reg="aprobar" data-id="' + r.id + '">✔ Aprobar y publicar</button><button class="no" data-reg="descartar" data-id="' + r.id + '">Descartar</button>';
        else if (r.estado === "aprobado") acc = '<div class="fila">' + (r.lat ? "" : '<input class="coords" data-id="' + r.id + '" placeholder="Agregar ubicación" style="flex:1;min-width:200px;width:auto"><button data-reg="ubicar" data-id="' + r.id + '">📍 Guardar ubicación</button>') + '<button data-nuevo-dist="registro" data-id="' + r.id + '">🏅 Distintivo</button><button class="no" data-reg="retirar" data-id="' + r.id + '">Retirar del directorio</button>';
        else acc = '<div class="fila"><button data-reg="reactivar" data-id="' + r.id + '">↺ Volver a publicar</button>';
        return '<div class="caja' + (["descartado", "retirado"].includes(r.estado) ? " hecho" : "") + (dup && r.estado === "pendiente" ? " alerta" : "") + '"><div class="titulo"><b>' + esc(p.nombre) + "</b>" + tag(r.estado) + " " + chipsDist("registro", r.id) + " " + chipVisita("registro", r.id) + " <small>REG-" + r.id + " · " + esc(p.categoria) + " · " + esc(r.creado.slice(0, 10)) + (r.verificado_en ? " · ✔ visitado " + esc(r.verificado_en) : "") + (r.estado === "aprobado" && !r.lat ? " · sin ubicación en el mapa" : "") + "</small></div>" +
          esc(p.descripcion) + "<br>" + esc(p.domicilio) + ", " + esc(p.colonia) + ", " + esc(p.municipio) +
          "<br><small>Tel. " + esc(p.telefono) + (p.whatsapp ? " · WhatsApp " + esc(p.whatsapp) : "") + (p.horario ? " · " + esc(p.horario) : "") + (p.materiales ? " · Materiales: " + esc(p.materiales) : "") + (p.compra ? " · Compra material" : "") + (p.web ? " · " + esc(p.web) : "") + "</small>" +
          '<div class="priv">🔒 Contacto privado: ' + esc(q.contacto || "—") + (q.correo ? " · " + esc(q.correo) : "") + (q.telefono_contacto ? " · " + esc(q.telefono_contacto) : "") + "</div>" +
          (r.notas ? '<div class="nota">' + esc(r.notas) + "</div>" : "") + dup + acc +
          contacto(q.telefono_contacto || p.telefono, p.whatsapp || q.telefono_contacto, msg, mapa) + (["pendiente", "aprobado"].includes(r.estado) ? botonesVisita("registro", r.id) : "") + '<button data-editar="registro" data-id="' + r.id + '">✎ Editar / notas</button></div></div>';
      }).join("") : vacio("No hay registros con este filtro.");
    },

    bolsa() {
      const l = D.publicaciones.filter(p => filtroDe(p.estado, { cerrado: ["entregado", "descartado", "vencido"] }) && coincide([p.titulo, p.descripcion, p.contacto_nombre, p.contacto_publico, p.colonia, "#" + p.id].join(" ")));
      return l.length ? l.map(p => '<div class="caja' + (!["pendiente", "publicado"].includes(p.estado) ? " hecho" : "") + '"><div class="titulo"><b>' + esc(p.titulo) + "</b>" + tag(p.estado) + " <small>#" + p.id + " · " + esc(p.segmento) + " · " + esc(ET_PUB[p.tipo] || p.tipo) + " · " + esc(p.categoria) + " · " + esc(p.creado.slice(0, 10)) + (p.vence ? " · vence " + esc(p.vence) : "") + "</small></div>" +
        (p.descripcion ? esc(p.descripcion) + "<br>" : "") + "<small>" + esc(p.cantidad) + (p.kg ? " · " + esc(p.kg) + " kg" : "") + " · " + esc(p.colonia) + " " + esc(p.municipio) + " · Contacto público: " + esc(p.contacto_nombre) + " " + esc(p.contacto_publico) + "</small>" +
        (p.privado && (p.privado.correo || p.privado.empresa) ? '<div class="priv">🔒 ' + esc(p.privado.empresa) + " " + esc(p.privado.correo) + "</div>" : "") +
        '<div class="fila">' + (p.estado === "pendiente" ? '<button class="si" data-pub="aprobar_pub" data-id="' + p.id + '">✔ Aprobar 30 días</button><button class="no" data-pub="descartar_pub" data-id="' + p.id + '">Descartar</button>'
          : p.estado === "publicado" ? '<button data-pub="entregado_pub" data-id="' + p.id + '">Marcar entregado</button><button data-pub="extender_pub" data-id="' + p.id + '">+30 días</button><button class="no" data-pub="descartar_pub" data-id="' + p.id + '">Quitar</button>' : "") +
        contacto(p.contacto_publico, p.contacto_publico, "Hola, le escribimos del IMBIO sobre su publicación «" + p.titulo + "» en la bolsa circular de ECIRCULAR.") + "</div></div>").join("") : vacio("No hay publicaciones con este filtro.");
    },

    reportes() {
      const l = D.reportes.filter(r => filtroDe(r.estado, {}) && coincide([r.nombre, r.lugar, r.comentario].join(" ")));
      return l.length ? l.map(r => '<div class="caja' + (r.estado !== "pendiente" ? " hecho" : "") + '"><div class="titulo"><b>' + esc(TIPO_REP[r.tipo] || r.tipo) + "</b> · " + esc(r.nombre) + tag(r.estado) + " <small>" + esc(r.lugar) + " · " + esc(r.directorio) + " · " + esc(r.creado) + "</small></div>" +
        (r.comentario ? esc(r.comentario) : "") +
        (r.estado === "pendiente" ? '<div class="fila"><button data-rep="atender" data-id="' + r.id + '">Marcar atendido</button>' +
          '<button class="si" data-a2="verificar" data-lugar="' + esc(r.lugar) + '" data-id="' + r.id + '">✔ Verificar lugar</button>' +
          '<button class="no" data-a2="cerrar" data-lugar="' + esc(r.lugar) + '" data-id="' + r.id + '">Marcar cerrado</button></div>' : "") + "</div>").join("") : vacio("No hay reportes con este filtro.");
    },

    visitas() {
      const f = est.filtro.visitas, h = hoy();
      let l = D.visitas.filter(v => {
        if (f === "programada" && v.estado !== "programada") return false;
        if (f === "hoy" && !(v.estado === "programada" && v.fecha <= h)) return false;
        if (f === "realizada" && v.estado !== "realizada") return false;
        const e = expediente(v);
        return coincide([v.nombre, v.responsable, v.observaciones, v.atendio, e && e.dir].join(" "));
      });
      if (f === "programada" || f === "hoy") l = l.slice().sort((a, b) => (a.fecha + (a.hora || "")).localeCompare(b.fecha + (b.hora || "")));
      const cab = '<div class="fila"><small>Programa la visita desde la tarjeta del negocio (Composta o Negocios). En campo, abre este panel en el celular y usa «Registrar visita»: toma la ubicación y las fotos ahí mismo.</small></div>';
      return cab + (l.length ? l.map(v => {
        const e = expediente(v) || {};
        const atr = v.estado === "programada" && v.fecha < h;
        const ck = v.checklist || {}, items = CHECK[v.origen].si.filter(([k]) => ck[k]).map(([k, t]) => (ck[k] === "si" ? "✅" : ck[k] === "no" ? "❌" : "➖") + " " + t.replace(/^¿|\?$/g, ""));
        return '<div class="caja' + (v.estado === "cancelada" ? " hecho" : "") + (atr ? " alerta" : "") + '"><div class="titulo"><b>' + esc(v.nombre) + "</b>" + tag(v.estado === "realizada" ? v.resultado : atr ? "atrasada" : v.estado) + (v.estado === "realizada" ? (v.firmado_en ? ' <span class="tag aprobado">✍ Acta firmada</span>' : ' <span class="tag pendiente">Acta sin firmar</span>') : "") +
          " <small>" + (v.origen === "composta" ? "🌱 Composta #" : "🏪 REG-") + v.origen_id + " · " + (v.estado === "realizada" ? "visitado " + esc(Distintivo.fecha(v.realizada_en)) : "📅 " + esc(Distintivo.fecha(v.fecha)) + (v.hora ? " " + esc(v.hora) : "")) + (v.responsable ? " · 👤 " + esc(v.responsable) : "") + "</small></div>" +
          (e.dir ? esc(e.dir) : "") + (v.nota ? '<div class="nota">' + esc(v.nota) + "</div>" : "") +
          (v.estado === "realizada" ? '<div class="priv">' + (v.atendio ? "Atendió: " + esc(v.atendio) + "<br>" : "") + (items.length ? items.map(esc).join("<br>") : "") + Object.entries(ck).filter(([k]) => CHECK[v.origen].textos.some(([t]) => t === k) && ck[k]).map(([k, x]) => "<br><small>" + esc(CHECK[v.origen].textos.find(([t]) => t === k)[1]) + ": <b>" + esc(x) + "</b></small>").join("") + (v.observaciones ? "<br><b>Observaciones:</b> " + esc(v.observaciones) : "") + "</div>" : "") +
          '<div class="fila">' + (v.estado === "programada" ? '<button class="si" data-visita-reg="' + v.origen + '" data-id="' + v.origen_id + '" data-vid="' + v.id + '">📋 Registrar visita</button><button data-visita-prog="' + v.origen + '" data-id="' + v.origen_id + '" data-vid="' + v.id + '">Reprogramar</button><button class="no" data-visita-cancel="' + v.id + '">Cancelar</button>' : "") +
          contacto(e.tel, e.tel, "", e.mapa) + (v.lat ? '<a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps?q=' + v.lat + "," + v.lon + '">🛰 Punto GPS de la visita' + (v.precision_m ? " (±" + Math.round(v.precision_m) + " m)" : "") + "</a>" : "") +
          (v.fotos ? '<button data-visita-fotos="' + v.id + '">🖼 Fotos (' + v.fotos + ")</button>" : "") +
          (v.estado === "realizada" ? '<button class="' + (v.firmado_en ? "" : "si") + '" data-acta="' + v.id + '">📄 ' + (v.firmado_en ? "Acta firmada" : "Acta · firmar") + "</button>" : "") + "</div></div>";
      }).join("") : vacio(f === "programada" ? "No hay visitas programadas." : "No hay visitas con este filtro."));
    },

    distintivos() {
      const lim = sumarDias(hoy(), 30);
      const l = D.distintivos.filter(d => {
        const f = est.filtro.distintivos;
        if (f === "vigente" && d.situacion !== "vigente") return false;
        if (f === "porvencer" && !(d.situacion === "vigente" && d.vence && d.vence <= lim)) return false;
        if (f === "inactivo" && d.situacion === "vigente") return false;
        return coincide([d.folio, d.nombre, d.colonia, d.nota].join(" "));
      });
      return '<div class="fila"><button class="si" data-nuevo-dist="manual">＋ Emitir distintivo a otro negocio</button><a class="btn" href="/verificar" target="_blank" rel="noopener">Página pública de verificación</a></div>' +
        (l.length ? "<table><thead><tr><th>Folio</th><th>Negocio</th><th>Tipo</th><th>Vigencia</th><th></th></tr></thead><tbody>" + l.map(d => "<tr><td><b>" + esc(d.folio) + "</b></td><td>" + esc(d.nombre) + (d.colonia ? "<br><small>" + esc(d.colonia) + "</small>" : "") + (d.nota ? '<br><small class="tenue">' + esc(d.nota) + "</small>" : "") + "</td><td>" + esc(DIST_TXT[d.tipo] || d.tipo) + "</td><td>" + tag(d.situacion) + "<br><small>" + esc(Distintivo.fecha(d.emitido)) + " → " + esc(Distintivo.fecha(d.vence)) + '</small></td><td><div class="fila" style="margin:0"><button data-ver-dist="' + d.id + '">Ver / imprimir</button>' +
          (d.estado === "revocado" ? '<button data-dist="reactivar_distintivo" data-id="' + d.id + '">Reactivar</button>' : '<button data-dist="renovar_distintivo" data-id="' + d.id + '">Renovar</button><button class="no" data-dist="revocar_distintivo" data-id="' + d.id + '">Revocar</button>') + "</div></td></tr>").join("") + "</tbody></table>" : vacio("No hay distintivos con este filtro."));
    },

    lugares() {
      const l = D.ajustes.filter(a => coincide([a.lugar, a.nota].join(" ")));
      return '<div class="caja"><b>Verificar o cerrar un lugar por su clave</b><br><small>La clave aparece en los reportes (por ejemplo DENUE-10674452, ECOCE-AGS-0001, RM-plasttek o REG-3).</small>' +
        '<div class="fila"><input id="lugar" placeholder="Clave del lugar" style="flex:1;min-width:180px;width:auto"><input id="nota" placeholder="Nota (opcional)" style="flex:1;min-width:180px;width:auto"></div>' +
        '<div class="fila"><button class="si" data-a="verificar">✔ Verificar</button><button data-a="quitar_verificado">Quitar sello</button><button class="no" data-a="cerrar">Marcar cerrado</button><button data-a="reabrir">Reabrir</button></div></div>' +
        "<h2>Lugares con ajustes</h2>" + (l.length ? l.map(a => '<div class="lista-linea"><div><b>' + esc(a.lugar) + "</b> " + (a.cerrado ? tag("baja").replace("Baja", "Cerrado") : a.verificado ? '<span class="tag aprobado">verificado ' + esc(a.verificado_en) + "</span>" : '<span class="tag">sin sello</span>') + (a.nota ? "<br><small>" + esc(a.nota) + "</small>" : "") + "</div></div>").join("") : vacio("Sin ajustes todavía."));
    },

    bitacora() {
      const l = D.bitacora.filter(b => coincide([b.accion, b.objeto, b.detalle].join(" ")));
      return l.length ? "<table><thead><tr><th>Fecha (UTC)</th><th>Acción</th><th>Sobre</th><th>Detalle</th></tr></thead><tbody>" + l.map(b => "<tr><td>" + esc(b.creado) + "</td><td>" + esc(b.accion.replace(/_/g, " ")) + "</td><td>" + esc(b.objeto) + "</td><td>" + esc(b.detalle) + "</td></tr>").join("") + "</tbody></table>" : vacio("La bitácora empieza a registrar a partir de esta versión del panel.");
    }
  };

  // ---------- Formularios de edición ----------
  function formulario(titulo, campos) {
    return new Promise(res => {
      $("form-titulo").textContent = titulo;
      $("form-campos").innerHTML = campos.map(c => '<label>' + esc(c.l) + (c.op ? '<select name="' + c.k + '">' + c.op.map(([v, t]) => '<option value="' + esc(v) + '"' + (v === (c.v || "") ? " selected" : "") + ">" + esc(t) + "</option>").join("") + "</select>"
        : c.tipo ? '<input type="' + c.tipo + '" name="' + c.k + '" value="' + esc(c.v) + '"' + (c.req ? " required" : "") + ">"
        : c.area ? '<textarea name="' + c.k + '" maxlength="' + (c.max || 1000) + '">' + esc(c.v) + "</textarea>" : '<input name="' + c.k + '" value="' + esc(c.v) + '" maxlength="' + (c.max || 200) + '"' + (c.ph ? ' placeholder="' + esc(c.ph) + '"' : "") + ">") + "</label>").join("");
      const dlg = $("dlg-form");
      dlg.onclose = () => {
        if (dlg.returnValue !== "ok") return res(null);
        const o = {}; new FormData($("form-edit")).forEach((v, k) => o[k] = v); res(o);
      };
      dlg.returnValue = ""; dlg.showModal();
    });
  }
  async function editarComposta(c) {
    const o = await formulario("Editar inscripción #" + c.id, [
      { k: "negocio", l: "Nombre del negocio", v: c.negocio, max: 120 },
      { k: "giro", l: "Giro", v: c.giro, op: Object.entries(GIRO) },
      { k: "domicilio", l: "Domicilio", v: c.domicilio }, { k: "colonia", l: "Colonia", v: c.colonia, max: 100 },
      { k: "contacto", l: "Persona de contacto", v: c.contacto, max: 120 }, { k: "telefono", l: "Teléfono", v: c.telefono, max: 30 }, { k: "correo", l: "Correo", v: c.correo, max: 120 },
      { k: "modalidad", l: "Modalidad", v: c.modalidad, op: [["recoleccion", "Recolección"], ["entrega", "Lo lleva a Chaneques"]] },
      { k: "kg_semana", l: "Cantidad por semana", v: c.kg_semana, max: 40 },
      { k: "dia_recoleccion", l: "Día y hora de recolección acordados", v: c.dia_recoleccion, max: 80, ph: "Ej. martes y viernes, 2 p.m." },
      { k: "notas", l: "Notas internas (no se publican)", v: c.notas, area: 1 }
    ]);
    if (!o) return;
    await accion("editar_composta", { id: c.id, campos: o }); toast("Inscripción actualizada"); await cargar();
  }
  async function editarRegistro(r) {
    const p = r.publico;
    const o = await formulario("Editar REG-" + r.id, [
      { k: "nombre", l: "Nombre", v: p.nombre, max: 120 }, { k: "descripcion", l: "Descripción", v: p.descripcion, area: 1, max: 400 },
      { k: "domicilio", l: "Domicilio", v: p.domicilio }, { k: "colonia", l: "Colonia", v: p.colonia, max: 100 }, { k: "municipio", l: "Municipio", v: p.municipio, max: 60 },
      { k: "telefono", l: "Teléfono", v: p.telefono, max: 30 }, { k: "whatsapp", l: "WhatsApp", v: p.whatsapp, max: 30 }, { k: "horario", l: "Horario", v: p.horario, max: 120 },
      { k: "materiales", l: "Materiales", v: p.materiales }, { k: "web", l: "Web o redes", v: p.web },
      { k: "notas", l: "Notas internas (no se publican)", v: r.notas, area: 1 }
    ]);
    if (!o) return;
    const notas = o.notas; delete o.notas;
    await accion("editar_registro", { id: r.id, campos: o });
    if ((notas || "") !== (r.notas || "")) await accion("nota_registro", { id: r.id, notas });
    toast("Registro actualizado"); await cargar();
  }

  // ---------- Editor del distintivo ----------
  let dist = null; // {id?, folio?, origen, origen_id, tel, contacto}
  const campoD = k => $("d-" + k);
  function vistaDist() {
    const o = { tipo: campoD("tipo").value, nombre: campoD("nombre").value, lema: campoD("lema").value, colonia: campoD("colonia").value, logo };
    if (dist && dist.folio) Object.assign(o, { folio: dist.folio, emitido: dist.emitido, vence: dist.vence });
    else Object.assign(o, { emitido: hoy(), vence: sumarDias(hoy(), Math.round(+campoD("meses").value * 30.4)) });
    $("d-vista").innerHTML = Distintivo.svg(o);
  }
  async function abrirDist(datos) {
    if (!logo) logo = await Distintivo.logoDataUrl();
    dist = datos;
    ["tipo", "nombre", "lema", "colonia", "nota"].forEach(k => campoD(k).value = datos[k] || (k === "tipo" ? "tierra_viva" : ""));
    const emitido = !!datos.folio;
    $("dist-titulo").textContent = emitido ? "Distintivo " + datos.folio : "Emitir distintivo";
    $("d-emitir").hidden = emitido; $("d-guardar").hidden = !emitido; $("d-salidas").hidden = !emitido;
    $("d-meses-l").hidden = emitido; campoD("tipo").disabled = emitido;
    $("d-estado").innerHTML = emitido ? tag(datos.situacion || "vigente") + " Emitido " + esc(Distintivo.fecha(datos.emitido)) + " · vence " + esc(Distintivo.fecha(datos.vence)) : "Revisa la vista previa. Al emitir se asigna un folio único y el código QR de verificación.";
    const w = digitos(datos.tel);
    $("d-wa").hidden = !(emitido && w.length === 10);
    if (emitido && w.length === 10) $("d-wa").href = "https://wa.me/52" + w + "?text=" + encodeURIComponent("¡Felicidades! " + datos.nombre + " recibió el distintivo " + (Distintivo.TIPOS[datos.tipo] ? Distintivo.TIPOS[datos.tipo].l1 + " " + Distintivo.TIPOS[datos.tipo].l2 : "") + " del programa ECIRCULAR del IMBIO, folio " + datos.folio + ". Cualquier persona puede verificarlo aquí: " + Distintivo.url(datos.folio));
    vistaDist();
    if (!$("dlg-dist").open) $("dlg-dist").showModal();
  }
  function abrirDistExistente(id) {
    const d = D.distintivos.find(x => x.id === id); if (!d) return;
    let tel = "";
    if (d.origen === "composta") { const c = D.composta.find(x => x.id === d.origen_id); tel = c && c.telefono; }
    if (d.origen === "registro") { const r = D.registros.find(x => x.id === d.origen_id); tel = r && (r.publico.whatsapp || r.publico.telefono); }
    abrirDist({ ...d, tel });
  }
  function nuevoDist(origen, id) {
    if (origen === "composta") { const c = D.composta.find(x => x.id === id); return abrirDist({ tipo: "tierra_viva", nombre: c.negocio, colonia: c.colonia, origen, origen_id: id, tel: c.telefono }); }
    if (origen === "registro") { const r = D.registros.find(x => x.id === id); return abrirDist({ tipo: tipoPorCategoria(r.publico.categoria), nombre: r.publico.nombre, colonia: r.publico.colonia, origen, origen_id: id, tel: r.publico.whatsapp || r.publico.telefono }); }
    abrirDist({ tipo: "repara", nombre: "", origen: "manual" });
  }
  ["tipo", "nombre", "lema", "colonia", "meses"].forEach(k => campoD(k).addEventListener("input", vistaDist));
  $("d-cerrar").addEventListener("click", () => $("dlg-dist").close());
  $("d-emitir").addEventListener("click", async () => {
    if (!campoD("nombre").value.trim()) { toast("Escribe el nombre del negocio", true); return; }
    const previos = dist.origen !== "manual" ? distDe(dist.origen, dist.origen_id).filter(d => d.situacion === "vigente" && d.tipo === campoD("tipo").value) : [];
    if (previos.length && !confirm("Este negocio ya tiene el distintivo vigente " + previos[0].folio + ". ¿Emitir otro de todos modos?")) return;
    try {
      const r = await accion("emitir_distintivo", { tipo: campoD("tipo").value, nombre: campoD("nombre").value, lema: campoD("lema").value, colonia: campoD("colonia").value, meses: campoD("meses").value, nota: campoD("nota").value, origen: dist.origen, origen_id: dist.origen_id });
      await cargar();
      toast("Folio " + r.folio + " emitido");
      const d = D.distintivos.find(x => x.folio === r.folio);
      if (d) abrirDist({ ...d, tel: dist.tel });
    } catch (er) { toast(er.message, true); }
  });
  $("d-guardar").addEventListener("click", async () => {
    try {
      await accion("editar_distintivo", { id: dist.id, nombre: campoD("nombre").value, lema: campoD("lema").value, colonia: campoD("colonia").value, nota: campoD("nota").value });
      await cargar(); toast("Distintivo actualizado"); abrirDistExistente(dist.id);
    } catch (er) { toast(er.message, true); }
  });
  $("d-imprimir").addEventListener("click", () => { if (!Distintivo.imprimir($("d-vista").innerHTML, "Distintivo " + dist.folio)) toast("Permite las ventanas emergentes para imprimir", true); });
  $("d-png").addEventListener("click", () => Distintivo.png($("d-vista").innerHTML, "distintivo-" + dist.folio).catch(() => toast("No se pudo generar la imagen", true)));
  $("d-copiar").addEventListener("click", async () => { try { await navigator.clipboard.writeText(Distintivo.url(dist.folio)); toast("Enlace copiado"); } catch (e) { prompt("Copia el enlace:", Distintivo.url(dist.folio)); } });

  // ---------- Visitas de verificación ----------
  const CHECK = {
    composta: {
      si: [["existe", "¿El negocio existe y opera en el domicilio?"], ["genera", "¿Genera residuos vegetales (fruta, verdura, flores)?"], ["contenedor", "¿Tiene o acepta un contenedor o tambo para separarlos?"],
        ["separa", "¿Los separa sin plástico, vidrio ni otros residuos?"], ["acceso", "¿Hay acceso para la recolección?"], ["distintivo", "¿Acepta colocar el distintivo a la vista?"]],
      textos: [["cantidad", "Cantidad estimada por semana"], ["dia_recoleccion", "Día y hora de recolección acordados"]]
    },
    registro: {
      si: [["existe", "¿El negocio existe y opera en el domicilio?"], ["datos", "¿El nombre, teléfono y horario registrados son correctos?"], ["actividad", "¿Realiza la actividad declarada (reparación, segunda mano o reciclaje)?"],
        ["orden", "¿El lugar es ordenado, sin quema, tiradero ni escurrimientos?"], ["distintivo", "¿Acepta colocar el distintivo a la vista?"]],
      textos: [["materiales", "Servicios o materiales que confirmaste"]]
    }
  };
  function expediente(v) {
    if (v.origen === "composta") { const c = D.composta.find(x => x.id === v.origen_id); return c && { obj: c, nombre: c.negocio, dir: [c.domicilio, c.colonia].filter(Boolean).join(", "), tel: c.telefono, mapa: mapaDir(c.domicilio, c.colonia), estado: c.estado }; }
    const r = D.registros.find(x => x.id === v.origen_id); if (!r) return null;
    const p = r.publico; return { obj: r, nombre: p.nombre, dir: [p.domicilio, p.colonia, p.municipio].filter(Boolean).join(", "), tel: p.whatsapp || p.telefono || (r.privado || {}).telefono_contacto, mapa: r.lat ? "https://www.google.com/maps?q=" + r.lat + "," + r.lon : mapaDir(p.domicilio, p.colonia, p.municipio), estado: r.estado };
  }
  const recordar = (k, v) => { try { if (v === undefined) return localStorage.getItem("eci-" + k) || ""; localStorage.setItem("eci-" + k, v); } catch (e) { return ""; } };
  async function programarVisita(origen, id, vid) {
    const e = expediente({ origen, origen_id: id }); const v = vid ? D.visitas.find(x => x.id === vid) : {};
    const o = await formulario((vid ? "Reprogramar" : "Programar") + " visita · " + e.nombre, [
      { k: "fecha", l: "Fecha", v: v.fecha || sumarDias(hoy(), 1), tipo: "date", req: 1 }, { k: "hora", l: "Hora", v: v.hora || "10:00", tipo: "time" },
      { k: "responsable", l: "Quién hará la visita", v: v.responsable || recordar("responsable"), max: 80 }, { k: "nota", l: "Indicaciones (opcional)", v: v.nota, max: 300, ph: "Ej. preguntar por la encargada; llevar distintivo" }
    ]);
    if (!o) return;
    if (o.responsable) recordar("responsable", o.responsable);
    await api("/api/admin/visita", { accion: "programar", id: vid || undefined, origen, origen_id: id, nombre: e.nombre, ...o });
    toast("Visita programada para el " + Distintivo.fecha(o.fecha)); await cargar();
  }
  let vis = null, fotos = [], gps = null;
  function registrarVisita(origen, id, vid) {
    const e = expediente({ origen, origen_id: id }); if (!e) return;
    vis = { origen, origen_id: id, vid, e }; fotos = []; gps = null;
    const ck = CHECK[origen];
    $("v-titulo").textContent = "Visita de verificación · " + e.nombre;
    const o = e.obj, p = o.publico || o;
    $("v-datos").innerHTML = "<b>Lo que declaró:</b> " + esc(e.dir) + " · 📞 " + esc(e.tel || "—") + (origen === "composta" ? " · " + esc(GIRO[o.giro] || o.giro) + (o.kg_semana ? " · " + esc(o.kg_semana) + " por semana" : "") : " · " + esc(p.categoria) + (p.horario ? " · " + esc(p.horario) : "") + (p.descripcion ? "<br>" + esc(p.descripcion) : "")) +
      '<div class="fila">' + contacto(e.tel, e.tel, "", e.mapa) + "</div>";
    $("v-check").innerHTML = ck.si.map(([k, t]) => '<div class="item"><span>' + esc(t) + '</span><div class="seg">' + [["si", "Sí"], ["no", "No"], ["na", "N/A"]].map(([v, l]) => '<label class="' + v + '"><input type="radio" name="ck-' + k + '" value="' + v + '">' + l + "</label>").join("") + "</div></div>").join("");
    $("v-textos").innerHTML = ck.textos.map(([k, t]) => "<label>" + esc(t) + '<input data-ckt="' + k + '" maxlength="120" value="' + esc(k === "dia_recoleccion" ? o.dia_recoleccion || "" : k === "cantidad" ? o.kg_semana || "" : "") + '"></label>').join("");
    $("v-gps-txt").textContent = "Sin ubicación"; $("v-mini").innerHTML = ""; $("v-atendio").value = ""; $("v-obs").value = "";
    $("v-responsable").value = (vid && (D.visitas.find(x => x.id === vid) || {}).responsable) || recordar("responsable");
    document.querySelectorAll('#v-res input').forEach(i => i.checked = false);
    const pend = e.estado === "pendiente";
    $("v-aprobar-l").hidden = !pend; $("v-aprobar").checked = false;
    $("v-aprobar-txt").textContent = origen === "composta" ? "Si cumple: aprobar la inscripción y emitir el distintivo Tierra Viva al guardar" : "Si cumple: aprobar y publicar el negocio (con la ubicación tomada aquí) al guardar";
    $("dlg-visita").showModal();
  }
  $("v-gps").addEventListener("click", () => {
    if (!navigator.geolocation) { toast("Este navegador no da ubicación", true); return; }
    $("v-gps-txt").textContent = "Buscando señal…";
    navigator.geolocation.getCurrentPosition(pos => {
      gps = { lat: pos.coords.latitude, lon: pos.coords.longitude, precision: pos.coords.accuracy };
      $("v-gps-txt").innerHTML = gps.lat.toFixed(5) + ", " + gps.lon.toFixed(5) + " · ±" + Math.round(gps.precision) + " m " + (gps.precision > 60 ? '<b style="color:#B91C1C">(precisión baja; sal a la calle y repite)</b>' : "✅");
    }, err => { $("v-gps-txt").textContent = "No se pudo: " + (err.code === 1 ? "permite el acceso a la ubicación" : "sin señal, intenta de nuevo"); }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
  });
  function reducir(file) {
    return new Promise((res, rej) => {
      const img = new Image(), u = URL.createObjectURL(file);
      img.onload = () => {
        const m = 1280, k = Math.min(1, m / Math.max(img.width, img.height)), cv = document.createElement("canvas");
        cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
        const x = cv.getContext("2d"); x.drawImage(img, 0, 0, cv.width, cv.height);
        x.font = Math.round(cv.width / 40) + "px sans-serif"; x.fillStyle = "rgba(0,0,0,.55)"; const pie = "IMBIO · " + new Date().toLocaleString("es-MX") + (gps ? " · " + gps.lat.toFixed(5) + ", " + gps.lon.toFixed(5) : "");
        const h = Math.round(cv.width / 40) + 12; x.fillRect(0, cv.height - h, cv.width, h); x.fillStyle = "#fff"; x.fillText(pie, 8, cv.height - 8);
        URL.revokeObjectURL(u);
        let q = 0.72, d = cv.toDataURL("image/jpeg", q);
        while (d.length > 400000 && q > 0.35) { q -= 0.1; d = cv.toDataURL("image/jpeg", q); }
        res(d);
      };
      img.onerror = rej; img.src = u;
    });
  }
  function pintarMini() { $("v-mini").innerHTML = fotos.map((f, i) => '<div class="x"><img src="' + f + '" alt="Foto ' + (i + 1) + '"><button type="button" data-quitar-foto="' + i + '">✕</button></div>').join(""); }
  $("v-fotos").addEventListener("change", async e => {
    for (const f of [...e.target.files]) { if (fotos.length >= 4) { toast("Máximo 4 fotos", true); break; } try { fotos.push(await reducir(f)); } catch (er) { toast("No se pudo leer una foto", true); } }
    e.target.value = ""; pintarMini();
  });
  $("v-mini").addEventListener("click", e => { const b = e.target.closest("[data-quitar-foto]"); if (b) { fotos.splice(+b.dataset.quitarFoto, 1); pintarMini(); } });
  $("v-cancelar").addEventListener("click", () => { if ((fotos.length || $("v-obs").value) && !confirm("¿Salir sin guardar la visita?")) return; $("dlg-visita").close(); });
  $("v-guardar").addEventListener("click", async () => {
    const res = (document.querySelector("#v-res input:checked") || {}).value;
    if (!res) { toast("Elige el resultado de la visita", true); return; }
    const checklist = {};
    CHECK[vis.origen].si.forEach(([k]) => { const i = document.querySelector('input[name="ck-' + k + '"]:checked'); if (i) checklist[k] = i.value; });
    document.querySelectorAll("[data-ckt]").forEach(i => { if (i.value.trim()) checklist[i.dataset.ckt] = i.value.trim(); });
    const faltan = CHECK[vis.origen].si.filter(([k]) => !checklist[k]).length;
    if (faltan && res !== "no_localizado" && !confirm("Faltan " + faltan + " puntos de la lista por contestar. ¿Guardar así?")) return;
    const resp = $("v-responsable").value.trim(); if (resp) recordar("responsable", resp);
    const b = $("v-guardar"); b.disabled = true; b.textContent = "Guardando…";
    try {
      const rv = await api("/api/admin/visita", { accion: "registrar", id: vis.vid || undefined, origen: vis.origen, origen_id: vis.origen_id, nombre: vis.e.nombre, resultado: res, checklist, observaciones: $("v-obs").value, atendio: $("v-atendio").value, responsable: resp, lat: gps && gps.lat, lon: gps && gps.lon, precision: gps && gps.precision, fotos });
      $("dlg-visita").close();
      const aprobar = $("v-aprobar").checked && !$("v-aprobar-l").hidden && (res === "cumple" || res === "observaciones");
      const o = vis.origen, oid = vis.origen_id;
      if (aprobar && o === "composta") { await accion("aprobar_composta", { id: oid }); toast("Visita guardada e inscripción aprobada"); }
      else if (aprobar && o === "registro") { await accion("aprobar_registro", { id: oid, lat: gps && gps.lat, lon: gps && gps.lon, verificado: true }); toast("Visita guardada y negocio publicado"); }
      else toast("Visita guardada. Ahora firma el acta.");
      await cargar();
      abrirActa(rv.id, aprobar ? () => nuevoDist(o, oid) : null);
    } catch (er) { toast(er.message, true); }
    finally { b.disabled = false; b.textContent = "Guardar visita"; }
  });
  async function verFotos(vid) {
    const v = D.visitas.find(x => x.id === vid);
    $("f-titulo").textContent = "Fotos · " + (v ? v.nombre : "visita");
    $("f-lista").innerHTML = "Cargando…"; $("dlg-fotos").showModal();
    try {
      const { fotos: ids } = await api("/api/admin/visita?visita=" + vid);
      const urls = await Promise.all(ids.map(async i => { const r = await fetch("/api/admin/visita?foto=" + i, { headers: { Authorization: "Bearer " + clave } }); return URL.createObjectURL(await r.blob()); }));
      $("f-lista").innerHTML = urls.map(u => '<a href="' + u + '" target="_blank"><img src="' + u + '" alt="Foto de la visita"></a>').join("") || "Sin fotos.";
    } catch (er) { $("f-lista").textContent = er.message; }
  }
  function verVisita(vid) { est.tab = "visitas"; est.filtro.visitas = "realizada"; const v = D.visitas.find(x => x.id === vid); est.q = v ? v.nombre : ""; $("buscar").value = est.q; render(); }

  // ---------- Acta de visita ----------
  let acta = null;
  function pad(id) {
    const c = $(id), x = c.getContext("2d"); let dib = false, usado = false, ult = null;
    function ajustar() { const r = c.getBoundingClientRect(), k = window.devicePixelRatio || 1; if (!r.width) return; c.width = r.width * k; c.height = r.height * k; x.setTransform(k, 0, 0, k, 0, 0); x.lineWidth = 2.4; x.lineCap = x.lineJoin = "round"; x.strokeStyle = "#0B2545"; usado = false; }
    const pt = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    c.addEventListener("pointerdown", e => { dib = true; ult = pt(e); c.setPointerCapture(e.pointerId); x.beginPath(); x.arc(ult[0], ult[1], 1, 0, 7); x.fill(); usado = true; });
    c.addEventListener("pointermove", e => { if (!dib) return; const p = pt(e); x.beginPath(); x.moveTo(ult[0], ult[1]); x.lineTo(p[0], p[1]); x.stroke(); ult = p; usado = true; });
    ["pointerup", "pointercancel"].forEach(t => c.addEventListener(t, () => dib = false));
    return {
      ajustar, limpiar: () => { x.clearRect(0, 0, c.width, c.height); usado = false; }, usado: () => usado,
      png() { // recorta y reduce a máx. 600 px de ancho
        const d = x.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
        for (let y = 0; y < c.height; y += 2) for (let i = 0; i < c.width; i += 2) if (d[(y * c.width + i) * 4 + 3]) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 <= x0) return "";
        const w = x1 - x0 + 12, h = y1 - y0 + 12, k = Math.min(1, 600 / w), o = document.createElement("canvas");
        o.width = Math.round(w * k); o.height = Math.round(h * k);
        o.getContext("2d").drawImage(c, x0 - 6, y0 - 6, w, h, 0, 0, o.width, o.height);
        return o.toDataURL("image/png");
      }
    };
  }
  const pads = { "a-pad1": pad("a-pad1"), "a-pad2": pad("a-pad2") };
  document.querySelectorAll("[data-limpiar]").forEach(b => b.addEventListener("click", () => pads[b.dataset.limpiar].limpiar()));
  $("a-nofirma").addEventListener("change", e => { $("a-motivo-l").hidden = !e.target.checked; });
  const urlActa = t => location.origin + "/acta?t=" + encodeURIComponent(t);
  async function abrirActa(vid, despues) {
    try {
      const { token } = await api("/api/admin/visita", { accion: "preparar_acta", id: vid });
      const r = await fetch("/api/acta?t=" + encodeURIComponent(token)), d = await r.json();
      if (!d.ok) throw new Error(d.error);
      acta = { vid, token, d, despues };
      const a = d.acta, firmado = !!a.firmado_en;
      $("a-titulo").textContent = "Acta " + a.folio + " · " + a.nombre;
      $("a-estado").innerHTML = firmado ? (d.integridad === "integra" ? '<span class="tag aprobado">✍ Firmada e íntegra</span>' : '<span class="tag baja">⚠ No coincide con la huella</span>') : '<span class="tag pendiente">Borrador</span> Revisa el acta abajo, recaba las dos firmas y ciérrala.';
      $("a-firmar").hidden = firmado;
      if (!firmado) {
        $("a-atendio").value = a.atendio || ""; $("a-caracter").value = a.caracter_atendio || ""; $("a-resp").value = a.responsable || recordar("responsable"); $("a-cargo").value = a.cargo_responsable || recordar("cargo");
        $("a-nofirma").checked = false; $("a-motivo-l").hidden = true; $("a-motivo").value = "";
      }
      const v = D.visitas.find(x => x.id === vid), e = v && expediente(v), w = digitos(e && e.tel);
      $("a-wa").hidden = !(firmado && w.length === 10);
      if (w.length === 10) $("a-wa").href = "https://wa.me/52" + w + "?text=" + encodeURIComponent("Le compartimos el acta de la visita de verificación del IMBIO a " + a.nombre + " (folio " + a.folio + "): " + urlActa(token));
      $("a-vista").innerHTML = "<style>" + ActaVista.CSS + "</style>" + ActaVista.html(a, { url: urlActa(token), huella: d.huella, logo: logo || undefined, fotoUrl: id => "/api/acta?t=" + encodeURIComponent(token) + "&foto=" + id });
      if (!$("dlg-acta").open) $("dlg-acta").showModal();
      if (!firmado) requestAnimationFrame(() => { pads["a-pad1"].ajustar(); pads["a-pad2"].ajustar(); });
    } catch (er) { toast(er.message, true); }
  }
  $("a-cerrar").addEventListener("click", () => { $("dlg-acta").close(); });
  $("dlg-acta").addEventListener("close", () => { const f = acta && acta.despues; if (acta) acta.despues = null; if (f) f(); });
  $("a-firmar-btn").addEventListener("click", async () => {
    const nof = $("a-nofirma").checked, f1 = nof ? "" : pads["a-pad1"].png(), f2 = pads["a-pad2"].png();
    if (!nof && !f1) { toast("Falta la firma de quien atendió", true); return; }
    if (nof && !$("a-motivo").value.trim()) { toast("Escribe el motivo por el que no firmó", true); return; }
    if (!f2) { toast("Falta la firma del personal del IMBIO", true); return; }
    if (!$("a-resp").value.trim()) { toast("Escribe quién hizo la visita", true); return; }
    if (!confirm("Al firmar, el acta queda cerrada y ya no se puede modificar. ¿Continuar?")) return;
    recordar("responsable", $("a-resp").value.trim()); if ($("a-cargo").value.trim()) recordar("cargo", $("a-cargo").value.trim());
    const b = $("a-firmar-btn"); b.disabled = true;
    try {
      await api("/api/admin/visita", { accion: "firmar", id: acta.vid, firma_atendio: f1, firma_responsable: f2, motivo_sin_firma: nof ? $("a-motivo").value : "", atendio: $("a-atendio").value, caracter_atendio: $("a-caracter").value, responsable: $("a-resp").value, cargo_responsable: $("a-cargo").value });
      toast("Acta firmada y cerrada"); await cargar(); await abrirActa(acta.vid, acta.despues);
    } catch (er) { toast(er.message, true); } finally { b.disabled = false; }
  });
  $("a-imprimir").addEventListener("click", () => { if (!window.open(urlActa(acta.token) + "&imprimir=1", "_blank")) toast("Permite las ventanas emergentes", true); });
  $("a-copiar").addEventListener("click", async () => { try { await navigator.clipboard.writeText(urlActa(acta.token)); toast("Enlace copiado"); } catch (e) { prompt("Copia el enlace:", urlActa(acta.token)); } });
  $("a-compartir").addEventListener("click", async () => {
    const u = urlActa(acta.token);
    if (navigator.share) { try { await navigator.share({ title: "Acta " + acta.d.acta.folio, text: "Acta de visita de verificación del IMBIO · " + acta.d.acta.nombre, url: u }); return; } catch (e) { if (e.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(u); toast("Enlace copiado"); } catch (e) { prompt("Copia el enlace:", u); }
  });

  // ---------- Eventos ----------
  function coords(txt) {
    const m = String(txt).match(/(-?\d{1,2}\.\d+)\s*,\s*\+?(-?\d{2,3}\.\d+)/) || String(txt).match(/@(-?\d{1,2}\.\d+),(-?\d{2,3}\.\d+)/);
    return m ? [parseFloat(m[1]), parseFloat(m[2])] : [null, null];
  }
  $("login").addEventListener("submit", async e => {
    e.preventDefault(); clave = $("clave").value.trim();
    try { await cargar(); try { sessionStorage.setItem("eci-clave", clave); } catch (er) {} $("clave").value = ""; } catch (er) { $("lmsg").textContent = er.message; }
  });
  $("salir").addEventListener("click", salir);
  $("recargar").addEventListener("click", () => cargar().then(() => toast("Actualizado")).catch(er => toast(er.message, true)));
  $("buscar").addEventListener("input", e => { est.q = e.target.value; $("vista").innerHTML = (VISTAS[est.tab] || VISTAS.resumen)(); });

  document.addEventListener("click", async e => {
    const b = e.target.closest("button, .tag.folio, .tag[data-visita-ver], .tag[data-tab-ir]"); if (!b || $("panel").hidden || b.closest("dialog")) return;
    const id = parseInt(b.dataset.id, 10), ds = b.dataset;
    try {
      if (ds.tab) { est.tab = ds.tab; try { history.replaceState(null, "", "#" + ds.tab); } catch (er) {} render(); window.scrollTo(0, 0); return; }
      if ("filtro" in ds) { est.filtro[est.tab] = ds.filtro; render(); return; }
      if (ds.tabIr) { est.tab = ds.tabIr; render(); return; }
      if (ds.visitaProg) { await programarVisita(ds.visitaProg, id, parseInt(ds.vid, 10) || null); return; }
      if (ds.visitaReg) { registrarVisita(ds.visitaReg, id, parseInt(ds.vid, 10) || null); return; }
      if (ds.acta) { if (!logo) logo = await Distintivo.logoDataUrl(); abrirActa(parseInt(ds.acta, 10)); return; }
      if (ds.visitaFotos) { verFotos(parseInt(ds.visitaFotos, 10)); return; }
      if (ds.visitaVer) { verVisita(parseInt(ds.visitaVer, 10)); return; }
      if (ds.visitaCancel) { const n = prompt("¿Cancelar la visita? Motivo (opcional):", ""); if (n === null) return; await api("/api/admin/visita", { accion: "cancelar", id: parseInt(ds.visitaCancel, 10), nota: n }); await cargar(); toast("Visita cancelada"); return; }
      if (ds.verDist) { abrirDistExistente(parseInt(ds.verDist, 10)); return; }
      if (ds.nuevoDist) { nuevoDist(ds.nuevoDist, id); return; }
      if (ds.editar === "composta") { await editarComposta(D.composta.find(x => x.id === id)); return; }
      if (ds.editar === "registro") { await editarRegistro(D.registros.find(x => x.id === id)); return; }
      if (ds.a) {
        const lugar = $("lugar").value.trim(); if (!lugar) { toast("Escribe la clave del lugar", true); return; }
        await accion(ds.a, { lugar, nota: $("nota").value });
      } else if (ds.a2) {
        await accion(ds.a2, { lugar: ds.lugar }); await accion("atender_reporte", { id });
      } else if (ds.cmp === "aprobar") {
        await accion("aprobar_composta", { id }); await cargar(); toast("Inscripción aprobada"); nuevoDist("composta", id); return;
      } else if (ds.cmpEstado) {
        const txt = { baja: "¿Dar de baja o descartar esta inscripción?", duplicado: "¿Marcar esta inscripción como duplicada? Ya no contará en la lista." }[ds.cmpEstado];
        if (txt && !confirm(txt)) return;
        await accion("estado_composta", { id, estado: ds.cmpEstado });
      } else if (ds.pub) {
        if (ds.pub === "descartar_pub" && !confirm("¿Quitar esta publicación?")) return;
        await accion(ds.pub, { id });
      } else if (ds.rep) {
        await accion("atender_reporte", { id });
      } else if (ds.dist) {
        let nota;
        if (ds.dist === "revocar_distintivo") { nota = prompt("Motivo de la revocación (queda en la nota interna):", ""); if (nota === null) return; }
        await accion(ds.dist, { id, nota });
      } else if (ds.reg === "aprobar") {
        const [lat, lon] = coords(document.querySelector('.coords[data-id="' + id + '"]').value);
        if (lat == null && !confirm("Sin ubicación el negocio aparecerá en la lista pero no en el mapa. ¿Aprobar de todos modos?")) return;
        await accion("aprobar_registro", { id, lat, lon, verificado: document.querySelector('.ver[data-id="' + id + '"]').checked });
        await cargar(); toast("Negocio publicado");
        if (confirm("¿Emitir ahora su distintivo?")) nuevoDist("registro", id);
        return;
      } else if (ds.reg === "ubicar") {
        const [lat, lon] = coords(document.querySelector('.coords[data-id="' + id + '"]').value);
        if (lat == null) { toast("No reconozco esa ubicación", true); return; }
        await accion("ubicar_registro", { id, lat, lon });
      } else if (ds.reg === "descartar") {
        if (!confirm("¿Descartar este registro?")) return;
        await accion("descartar_registro", { id });
      } else if (ds.reg === "retirar") {
        if (!confirm("¿Retirar este negocio del directorio público?")) return;
        await accion("retirar_registro", { id });
      } else if (ds.reg === "reactivar") {
        await accion("reactivar_registro", { id });
      } else return;
      await cargar(); toast("Listo. Se refleja en el sitio en unos 2 minutos.");
    } catch (er) { toast(er.message, true); }
  });
  if (clave) cargar().catch(() => {});
})();
