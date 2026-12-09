/* Generador del distintivo ECIRCULAR (SVG imprimible con folio y código QR de verificación). */
(function () {
  const BASE = "https://e-circular.imbio.info/verificar?f=";
  const TIPOS = {
    tierra_viva: { l1: "NEGOCIO", l2: "TIERRA VIVA", color: "#15803D", claro: "#DCFCE7", lema: "Aquí separamos los residuos vegetales para hacer composta", prog: "Programa de composta" },
    repara: { l1: "AQUÍ SE", l2: "REPARA", color: "#B45309", claro: "#FEF3C7", lema: "Reparamos antes de tirar: alargamos la vida de las cosas", prog: "Directorio de reparación" },
    segunda_vida: { l1: "SEGUNDA", l2: "VIDA", color: "#6D28D9", claro: "#EDE9FE", lema: "Damos una segunda vida a los objetos", prog: "Reúso y segunda mano" },
    reciclaje: { l1: "PUNTO DE", l2: "RECICLAJE", color: "#0369A1", claro: "#E0F2FE", lema: "Recibimos materiales reciclables separados y limpios", prog: "Red de reciclaje" }
  };
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  const fecha = f => { if (!f) return "—"; const [a, m, d] = String(f).slice(0, 10).split("-"); return parseInt(d, 10) + " " + MES[parseInt(m, 10) - 1] + " " + a; };

  function icono(tipo, c) {
    const s = 'fill="none" stroke="' + c + '" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"';
    switch (tipo) {
      case "tierra_viva": return '<path d="M50 88V48" ' + s + '/><path d="M50 62C30 62 18 50 16 30 36 30 50 42 50 62Z" fill="' + c + '"/><path d="M50 50C52 30 66 17 86 15 86 35 72 49 50 50Z" fill="' + c + '"/><path d="M26 88H74" ' + s + '/>';
      case "repara": return '<path d="M66 14a20 20 0 0 0-19 27L16 72a8.5 8.5 0 0 0 12 12l31-31a20 20 0 0 0 27-19L74 46 63 43 60 32 72 20a20 20 0 0 0-6-6Z" fill="' + c + '"/>';
      case "segunda_vida": return '<path d="M20 52a30 30 0 0 1 52-22" ' + s + '/><path d="M74 14v17H57" ' + s + '/><path d="M80 48a30 30 0 0 1-52 22" ' + s + '/><path d="M26 86V69h17" ' + s + '/>';
      default: return '<path d="M56.7 18.7A32 32 0 0 1 81.5 55.6M73.8 71.4A32 32 0 0 1 29.4 74.5M19.6 59.9A32 32 0 0 1 39.1 19.9" ' + s + '/><path d="M89.4 56.9 80 64.4 73.6 54.2M24.3 80.6 22.5 68.7 34.6 68.4M36.3 12.4 47.5 16.9 41.8 27.4" ' + s + '/>';
    }
  }

  // Parte el nombre en 1 o 2 líneas y elige el tamaño de letra.
  function lineas(t, max) {
    t = String(t || "").trim().replace(/\s+/g, " ");
    if (t.length <= max) return [t];
    const p = t.split(" "); let a = "";
    while (p.length && (a + " " + p[0]).trim().length <= Math.max(max, Math.ceil(t.length / 2))) a = (a + " " + p.shift()).trim();
    if (!a) a = p.shift();
    return [a, p.join(" ")].filter(Boolean);
  }

  function qr(texto, x, y, tam) {
    if (typeof qrcode !== "function") return "";
    const q = qrcode(0, "M"); q.addData(texto); q.make();
    const n = q.getModuleCount(), m = tam / n; let d = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += "M" + (x + c * m).toFixed(2) + " " + (y + r * m).toFixed(2) + "h" + m.toFixed(2) + "v" + m.toFixed(2) + "h-" + m.toFixed(2) + "z";
    return '<path d="' + d + '" fill="#111827"/>';
  }

  function svg(o) {
    const t = TIPOS[o.tipo] || TIPOS.tierra_viva, c = t.color;
    const nom = lineas(o.nombre || "Nombre del negocio", 18), fs = nom.some(l => l.length > 18) ? 50 : nom.length > 1 ? 58 : 66;
    const lema = lineas(o.lema || t.lema, 40);
    const lugar = [o.colonia, o.municipio || "Pabellón de Arteaga"].filter(Boolean).join(" · ");
    const url = o.folio ? BASE + encodeURIComponent(o.folio) : "";
    const W = 800, H = 1100;
    let s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '" font-family="Segoe UI, Roboto, Helvetica, Arial, sans-serif">';
    s += '<rect width="800" height="1100" rx="36" fill="#fff"/>';
    s += '<rect x="14" y="14" width="772" height="1072" rx="28" fill="none" stroke="' + c + '" stroke-width="8"/>';
    s += '<path d="M14 42a28 28 0 0 1 28-28h716a28 28 0 0 1 28 28v228H14Z" fill="' + c + '"/>';
    if (o.logo) s += '<circle cx="84" cy="84" r="46" fill="#fff"/><image href="' + o.logo + '" x="46" y="46" width="76" height="76" preserveAspectRatio="xMidYMid meet"/>';
    s += '<text x="' + (o.logo ? 148 : 60) + '" y="76" fill="#fff" font-size="21" font-weight="600" letter-spacing="1">H. AYUNTAMIENTO DE PABELLÓN DE ARTEAGA</text>';
    s += '<text x="' + (o.logo ? 148 : 60) + '" y="104" fill="#fff" font-size="17" opacity=".9">Instituto Municipal de Biodiversidad y Protección Ambiental</text>';
    s += '<text x="400" y="188" fill="#fff" font-size="40" font-weight="600" text-anchor="middle" letter-spacing="6">' + esc(t.l1) + "</text>";
    s += '<text x="400" y="248" fill="#fff" font-size="64" font-weight="800" text-anchor="middle" letter-spacing="3">' + esc(t.l2) + "</text>";
    s += '<circle cx="400" cy="372" r="96" fill="' + t.claro + '" stroke="' + c + '" stroke-width="6"/>';
    s += '<g transform="translate(330 302) scale(1.4)">' + icono(o.tipo, c) + "</g>";
    let y = 530 + (nom.length > 1 ? 0 : 20);
    nom.forEach((l, i) => { s += '<text x="400" y="' + (y + i * (fs + 8)) + '" fill="#111827" font-size="' + fs + '" font-weight="800" text-anchor="middle">' + esc(l) + "</text>"; });
    y += nom.length * (fs + 8) + 10;
    s += '<text x="400" y="' + y + '" fill="#4B5563" font-size="26" text-anchor="middle">' + esc(lugar) + "</text>";
    y += 52;
    lema.forEach((l, i) => { s += '<text x="400" y="' + (y + i * 34) + '" fill="' + c + '" font-size="27" font-style="italic" text-anchor="middle">' + esc(l) + "</text>"; });
    // Bloque inferior: QR y datos del folio.
    s += '<line x1="60" y1="800" x2="740" y2="800" stroke="#E5E7EB" stroke-width="2"/>';
    if (url) { s += '<rect x="60" y="822" width="200" height="200" fill="#fff"/>' + qr(url, 66, 828, 188); }
    else s += '<rect x="60" y="822" width="200" height="200" rx="10" fill="#F3F4F6" stroke="#D1D5DB" stroke-dasharray="8 6"/><text x="160" y="928" font-size="20" fill="#9CA3AF" text-anchor="middle">QR al emitir</text>';
    s += '<text x="290" y="852" fill="#6B7280" font-size="20" letter-spacing="2">FOLIO</text>';
    s += '<text x="290" y="900" fill="#111827" font-size="44" font-weight="800">' + esc(o.folio || "POR ASIGNAR") + "</text>";
    s += '<text x="290" y="946" fill="#374151" font-size="22">Emitido: ' + esc(fecha(o.emitido)) + "</text>";
    s += '<text x="290" y="978" fill="#374151" font-size="22">Vigente hasta: ' + esc(fecha(o.vence)) + "</text>";
    s += '<text x="290" y="1014" fill="' + c + '" font-size="20" font-weight="600">Escanea el código para verificarlo</text>';
    s += '<text x="400" y="1066" fill="#6B7280" font-size="19" text-anchor="middle">ECIRCULAR · ' + esc(t.prog) + " · e-circular.imbio.info</text>";
    return s + "</svg>";
  }

  async function logoDataUrl() {
    try {
      const r = await fetch("assets/logo_ayuntamiento.jpg"); if (!r.ok || !/^image\//.test(r.headers.get("Content-Type") || "")) return "";
      const b = await r.blob();
      return await new Promise(res => { const f = new FileReader(); f.onload = () => res(f.result); f.onerror = () => res(""); f.readAsDataURL(b); });
    } catch (e) { return ""; }
  }

  function png(svgTxt, nombre) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => {
        const cv = document.createElement("canvas"); cv.width = 1600; cv.height = 2200;
        const x = cv.getContext("2d"); x.drawImage(img, 0, 0, 1600, 2200);
        cv.toBlob(b => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = nombre + ".png"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); res(); }, "image/png");
      };
      img.onerror = rej;
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgTxt);
    });
  }

  function imprimir(svgTxt, titulo) {
    const w = window.open("", "_blank");
    if (!w) return false;
    w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>' + esc(titulo) + '</title><style>@page{size:letter portrait;margin:10mm}html,body{margin:0;height:100%}body{display:flex;align-items:center;justify-content:center}svg{width:auto;height:96vh;max-width:100%}</style></head><body>' + svgTxt + "<script>window.onload=function(){setTimeout(function(){window.print()},200)}<\/script></body></html>");
    w.document.close();
    return true;
  }

  window.Distintivo = { TIPOS, svg, png, imprimir, logoDataUrl, url: f => BASE + encodeURIComponent(f), fecha };
})();
