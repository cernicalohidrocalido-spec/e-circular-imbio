(function () {
  const q = new URLSearchParams(location.search), t = q.get("t") || "", est = document.getElementById("estado");
  document.getElementById("css-acta").textContent = ActaVista.CSS;
  const url = location.origin + "/acta?t=" + encodeURIComponent(t);
  async function cargar() {
    try {
      const r = await fetch("/api/acta?t=" + encodeURIComponent(t)), d = await r.json();
      if (!d.ok) throw new Error(d.error || "No se pudo cargar");
      document.title = "Acta " + d.acta.folio + " · " + d.acta.nombre;
      est.className = "estado " + d.integridad;
      est.textContent = d.integridad === "integra" ? "✔ Acta firmada e íntegra: su contenido coincide con la huella registrada." : d.integridad === "borrador" ? "Borrador: esta acta aún no está firmada." : "⚠ El contenido no coincide con la huella registrada al firmar.";
      document.getElementById("hoja").innerHTML = ActaVista.html(d.acta, { url, huella: d.huella, fotoUrl: id => "/api/acta?t=" + encodeURIComponent(t) + "&foto=" + id });
      if (q.get("imprimir") === "1") {
        const imgs = [...document.images].filter(i => !i.complete);
        await Promise.all(imgs.map(i => new Promise(r => { i.onload = i.onerror = r; })));
        setTimeout(() => window.print(), 300);
      }
    } catch (e) { est.className = "estado error"; est.textContent = e.message; }
  }
  document.getElementById("imprimir").addEventListener("click", () => window.print());
  document.getElementById("compartir").addEventListener("click", async () => {
    if (navigator.share) { try { await navigator.share({ title: document.title, url }); return; } catch (e) { if (e.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(url); alert("Enlace copiado"); } catch (e) { prompt("Copia el enlace:", url); }
  });
  cargar();
})();
