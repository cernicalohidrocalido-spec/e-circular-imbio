import { json, texto, hashIp, excedeLimite, leerJson } from "../../lib/comun.js";

const CATEGORIAS = ["ropa", "calzado", "electronica", "electro", "muebles", "herreria", "cerrajeria", "bici", "autos", "maquinaria", "otros", "segunda", "reciclaje", "acopio"];

export async function onRequestPost({ request, env }) {
  let b;
  try { b = await leerJson(request, 8000); } catch { return json({ ok: false, error: "Solicitud inválida" }, 400); }
  if (b.sitio) return json({ ok: true });
  const d = {
    nombre: texto(b.nombre, 120), categoria: texto(b.categoria, 20), descripcion: texto(b.descripcion, 400),
    domicilio: texto(b.domicilio, 200), colonia: texto(b.colonia, 100), municipio: texto(b.municipio, 60),
    telefono: texto(b.telefono, 30), whatsapp: texto(b.whatsapp, 30), horario: texto(b.horario, 120),
    materiales: texto(b.materiales, 200), compra: !!b.compra, web: texto(b.web, 200)
  };
  const privado = { contacto: texto(b.contacto, 120), correo: texto(b.correo, 120), telefono_contacto: texto(b.telefono_contacto, 30) };
  if (!d.nombre || !d.domicilio || !d.municipio || !CATEGORIAS.includes(d.categoria)) return json({ ok: false, error: "Faltan el nombre, el tipo de negocio, el domicilio o el municipio." }, 400);
  if (!b.acepta) return json({ ok: false, error: "Es necesario aceptar el aviso de privacidad." }, 400);
  const ip = await hashIp(request);
  if (await excedeLimite(env.DB, "registros", ip, 5)) return json({ ok: false, error: "Recibimos varios registros desde tu conexión hoy. Intenta mañana." }, 429);
  await env.DB.prepare("INSERT INTO registros (publico, privado, ip_hash) VALUES (?, ?, ?)").bind(JSON.stringify(d), JSON.stringify(privado), ip).run();
  return json({ ok: true });
}
