(function () {
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const fecha = f => { if (!f) return "—"; const [a, m, d] = f.split("-"); return parseInt(d, 10) + " de " + MES[parseInt(m, 10) - 1] + " de " + a; };
  const res = document.getElementById("res"), inp = document.getElementById("folio");
  async function verificar(folio) {
    folio = String(folio || "").trim().toUpperCase();
    if (!folio) return;
    res.className = "caja"; res.innerHTML = "<p>Buscando " + esc(folio) + "…</p>";
    try {
      const r = await fetch("/api/distintivo?folio=" + encodeURIComponent(folio));
      const d = await r.json();
      if (!d.ok) { res.className = "caja mal"; res.innerHTML = '<div class="icono">✖</div><div class="estado">Folio no encontrado</div><p>' + esc(d.error || "") + " Revisa que esté bien escrito (por ejemplo TV-2026-001).</p>"; return; }
      const ok = d.situacion === "vigente";
      res.className = "caja " + (ok ? "ok" : "mal");
      res.innerHTML = '<div class="icono">' + (ok ? "✔" : "⚠") + '</div><div class="estado">' + (ok ? "Distintivo auténtico y vigente" : d.situacion === "revocado" ? "Distintivo revocado" : "Distintivo vencido") + "</div>" +
        '<div class="nombre">' + esc(d.nombre) + "</div><div>" + esc(d.programa) + "</div>" +
        "<dl><dt>Folio</dt><dd>" + esc(d.folio) + "</dd><dt>Ubicación</dt><dd>" + esc([d.colonia, d.municipio].filter(Boolean).join(", ")) + "</dd><dt>Emitido</dt><dd>" + esc(fecha(d.emitido)) + "</dd><dt>Vigente hasta</dt><dd>" + esc(fecha(d.vence)) + "</dd></dl>";
    } catch (e) { res.className = "caja mal"; res.innerHTML = "<p>No pudimos consultar en este momento. Intenta de nuevo.</p>"; }
  }
  document.getElementById("f").addEventListener("submit", e => { e.preventDefault(); verificar(inp.value); try { history.replaceState(null, "", "?f=" + encodeURIComponent(inp.value.trim().toUpperCase())); } catch (er) {} });
  const f = new URLSearchParams(location.search).get("f");
  if (f) { inp.value = f; verificar(f); }
})();
