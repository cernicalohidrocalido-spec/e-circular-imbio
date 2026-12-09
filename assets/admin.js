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
  const EST_TXT = { pendiente: "Pendiente", aprobado: "Activo", publicado: "Publicado", pausado: "Pausado", baja: "Baja", descartado: "Descartado", duplicado: "Duplicado", retirado: "Retirado", atendido: "Atendido", entregado: "Entregado", vigente: "Vigente", revocado: "Revocado", vencido: "Vencido" };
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

  // ---------- Pestañas ----------
  const pendientes = () => ({
    composta: D.composta.filter(c => c.estado === "pendiente").length,
    negocios: D.registros.filter(r => r.estado === "pendiente").length,
    bolsa: D.publicaciones.filter(p => p.estado === "pendiente").length,
    reportes: D.reportes.filter(r => r.estado === "pendiente").length,
    distintivos: D.distintivos.filter(d => d.situacion === "vigente" && d.vence && d.vence <= sumarDias(hoy(), 30)).length
  });
  function sumarDias(f, n) { const d = new Date(f + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  const TABS = [["resumen", "Resumen"], ["composta", "🌱 Composta"], ["negocios", "🏪 Negocios"], ["bolsa", "🔁 Bolsa"], ["reportes", "⚑ Reportes"], ["distintivos", "🏅 Distintivos"], ["lugares", "✔ Lugares"], ["bitacora", "Bitácora"]];
  const FILTROS = {
    composta: [["pendiente", "Pendientes"], ["aprobado", "Activos"], ["pausado", "Pausados"], ["baja", "Baja y duplicados"], ["", "Todos"]],
    negocios: [["pendiente", "Pendientes"], ["aprobado", "Publicados"], ["retirado", "Retirados y descartados"], ["", "Todos"]],
    bolsa: [["pendiente", "Pendientes"], ["publicado", "Publicadas"], ["cerrado", "Cerradas"], ["", "Todas"]],
    reportes: [["pendiente", "Pendientes"], ["atendido", "Atendidos"], ["", "Todos"]],
    distintivos: [["vigente", "Vigentes"], ["porvencer", "Por vencer (30 días)"], ["inactivo", "Revocados y vencidos"], ["", "Todos"]]
  };
  const FILTRO_INICIAL = { composta: "", negocios: "", bolsa: "", reportes: "", distintivos: "" };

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
        return '<div class="caja' + (["baja", "duplicado"].includes(c.estado) ? " hecho" : "") + (c._dup && c._dup.length && c.estado === "pendiente" ? " alerta" : "") + '"><div class="titulo"><b>' + esc(c.negocio) + "</b>" + tag(c.estado) + " " + chipsDist("composta", c.id) + " <small>#" + c.id + " · " + esc(GIRO[c.giro] || c.giro) + " · inscrito " + esc(c.creado.slice(0, 10)) + (c.aprobado_en ? " · activo desde " + esc(c.aprobado_en) : "") + "</small></div>" +
          esc(c.domicilio) + (c.colonia ? ", " + esc(c.colonia) : "") +
          '<div class="priv">👤 ' + esc(c.contacto || "Sin contacto") + " · 📞 " + esc(c.telefono) + (c.correo ? " · ✉ " + esc(c.correo) : "") + "<br>" + (c.modalidad === "entrega" ? "🚶 Lo lleva a Chaneques" : "🚚 Recolección") + (c.kg_semana ? " · " + esc(c.kg_semana) + " por semana" : "") + (c.dia_recoleccion ? " · 📅 <b>" + esc(c.dia_recoleccion) + "</b>" : "") + (c.comentarios ? "<br><small>Comentario del negocio: " + esc(c.comentarios) + "</small>" : "") + "</div>" +
          (c.notas ? '<div class="nota">' + esc(c.notas) + "</div>" : "") + dup +
          '<div class="fila">' + botones + contacto(c.telefono, null, msg, mapaDir(c.domicilio, c.colonia)) +
          '<button data-editar="composta" data-id="' + c.id + '">✎ Editar / notas</button>' + (c.estado === "aprobado" || c.estado === "pausado" ? '<button data-nuevo-dist="composta" data-id="' + c.id + '">🏅 Distintivo</button>' : "") + "</div></div>";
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
        return '<div class="caja' + (["descartado", "retirado"].includes(r.estado) ? " hecho" : "") + (dup && r.estado === "pendiente" ? " alerta" : "") + '"><div class="titulo"><b>' + esc(p.nombre) + "</b>" + tag(r.estado) + " " + chipsDist("registro", r.id) + " <small>REG-" + r.id + " · " + esc(p.categoria) + " · " + esc(r.creado.slice(0, 10)) + (r.verificado_en ? " · ✔ visitado " + esc(r.verificado_en) : "") + (r.estado === "aprobado" && !r.lat ? " · sin ubicación en el mapa" : "") + "</small></div>" +
          esc(p.descripcion) + "<br>" + esc(p.domicilio) + ", " + esc(p.colonia) + ", " + esc(p.municipio) +
          "<br><small>Tel. " + esc(p.telefono) + (p.whatsapp ? " · WhatsApp " + esc(p.whatsapp) : "") + (p.horario ? " · " + esc(p.horario) : "") + (p.materiales ? " · Materiales: " + esc(p.materiales) : "") + (p.compra ? " · Compra material" : "") + (p.web ? " · " + esc(p.web) : "") + "</small>" +
          '<div class="priv">🔒 Contacto privado: ' + esc(q.contacto || "—") + (q.correo ? " · " + esc(q.correo) : "") + (q.telefono_contacto ? " · " + esc(q.telefono_contacto) : "") + "</div>" +
          (r.notas ? '<div class="nota">' + esc(r.notas) + "</div>" : "") + dup + acc +
          contacto(q.telefono_contacto || p.telefono, p.whatsapp || q.telefono_contacto, msg, mapa) + '<button data-editar="registro" data-id="' + r.id + '">✎ Editar / notas</button></div></div>';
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
    const b = e.target.closest("button, .tag.folio"); if (!b || $("panel").hidden || b.closest("dialog")) return;
    const id = parseInt(b.dataset.id, 10), ds = b.dataset;
    try {
      if (ds.tab) { est.tab = ds.tab; try { history.replaceState(null, "", "#" + ds.tab); } catch (er) {} render(); window.scrollTo(0, 0); return; }
      if ("filtro" in ds) { est.filtro[est.tab] = ds.filtro; render(); return; }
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
