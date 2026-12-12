// Borra posts ya publicados por su id de Meta (Instagram o Facebook).
// Lo lanza el workflow «Borrar», con los secretos de la marca. Solo cuando él
// lo pide: borrar no se puede deshacer.
//   node herramientas/borrar.mjs creartbox 17917123245583713 473145069546753_1911924224273176
import { credenciales } from '../lib/cuentas.mjs';

const VERSION = process.env.META_API_VERSION || 'v26.0';
const [marca, ...ids] = process.argv.slice(2);
const { token } = credenciales(marca);
if (!token) { console.error(`Faltan las variables de ${marca}.`); process.exit(1); }
let mal = 0;
for (const id of ids) {
  const r = await fetch(`https://graph.facebook.com/${VERSION}/${id}?access_token=${encodeURIComponent(token)}`, { method: 'DELETE' });
  const d = await r.json().catch(() => ({}));
  if (d.error) { mal++; console.log(`${id}: no se pudo · ${d.error.message}`); }
  else console.log(`${id}: borrado`);
}
process.exit(mal ? 1 : 0);
