// Utilidades compartidas de las funciones de ECIRCULAR (Cloudflare Pages Functions + D1).
export const json = (obj, status = 200, extra = {}) =>
  new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra } });

export const texto = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);

export async function hashIp(request) {
  const ip = request.headers.get("CF-Connecting-IP") || "0";
  const dia = new Date().toISOString().slice(0, 10);
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + "|" + dia + "|ecircular"));
  return [...new Uint8Array(d)].slice(0, 12).map(b => b.toString(16).padStart(2, "0")).join("");
}

// Límite de envíos por persona y día (con la huella anónima del día; la IP no se guarda).
export async function excedeLimite(db, tabla, ip, max) {
  const r = await db.prepare(`SELECT COUNT(*) AS n FROM ${tabla} WHERE ip_hash = ? AND creado >= datetime('now','-1 day')`).bind(ip).first();
  return (r && r.n >= max);
}

export async function leerJson(request, maxBytes = 8000) {
  const t = await request.text();
  if (t.length > maxBytes) throw new Error("demasiado grande");
  return JSON.parse(t || "{}");
}

// Comparación en tiempo constante de la clave de administración.
export function claveValida(request, env) {
  const h = request.headers.get("Authorization") || "";
  const dada = h.startsWith("Bearer ") ? h.slice(7) : "";
  const real = String(env.ADMIN_CLAVE || "").replace(/^\uFEFF/, "").trim();
  if (!real || dada.length !== real.length) return false;
  let x = 0;
  for (let i = 0; i < real.length; i++) x |= real.charCodeAt(i) ^ dada.charCodeAt(i);
  return x === 0;
}

export async function sha256(t) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, "0")).join("");
}

export function tokenAleatorio(n = 24) {
  const c = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789", b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return [...b].map(x => c[x % c.length]).join("");
}

// Bolsa circular: tipos permitidos por segmento.
export const BOLSA = {
  ciudadano: ["regalo", "intercambio", "busco"],
  empresa: ["ofrezco", "busco"]
};
export const BOLSA_CATEGORIAS = ["muebles", "ropa", "electro", "electronica", "construccion", "jardin", "libros", "juguetes", "hogar",
  "plastico", "papel", "metal", "vidrio", "madera", "organico", "textil", "otros"];
