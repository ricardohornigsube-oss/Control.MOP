import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';
import {crearAplicacionCuentas} from './aplicacion.mjs';
import {crearProveedorCuentas} from './proveedor_cuentas.mjs';

export function configuracionServidor(env) {
  const requeridas = ['AMPLIFY_BACKEND_URL', 'AMPLIFY_BACKEND_PUBLISHABLE_KEY', 'ORIGENES_PERMITIDOS'];
  for (const nombre of requeridas) {
    if (!env[nombre]?.trim()) throw new Error(`Falta configurar ${nombre}`);
  }
  const origenesPermitidos = env.ORIGENES_PERMITIDOS.split(',').map(x => x.trim());
  if (origenesPermitidos.some(x => {
    try { const u = new URL(x); return u.protocol !== 'https:' || u.origin !== x; }
    catch { return true; }
  })) throw new Error('Los orígenes permitidos deben ser orígenes HTTPS exactos');
  const puerto = Number(env.PORT || 3000);
  if (!Number.isInteger(puerto) || puerto < 1 || puerto > 65535) throw new Error('Puerto inválido');
  if (env.HABILITAR_INVITACIONES && !['true', 'false'].includes(env.HABILITAR_INVITACIONES)) throw new Error('Configuración de invitaciones inválida');
  const invitacionesHabilitadas = env.HABILITAR_INVITACIONES === 'true';
  if (invitacionesHabilitadas && !env.ACTIVACION_CALLBACK_URL?.trim()) throw new Error('Falta configurar ACTIVACION_CALLBACK_URL');
  return {backendUrl:env.AMPLIFY_BACKEND_URL, clavePublicable:env.AMPLIFY_BACKEND_PUBLISHABLE_KEY, origenesPermitidos, puerto, invitacionesHabilitadas, callbackURL:env.ACTIVACION_CALLBACK_URL};
}

export async function iniciarServidor({env=process.env, conector, Pool, escuchar=true, crearAdmin, crearCliente} = {}) {
  const config = configuracionServidor(env);
  let proveedorCuentas;
  if (config.invitacionesHabilitadas) {
    if (!crearAdmin) ({createServerAdmin:crearAdmin} = await import('@aws-amplifygen3/auth-js/server'));
    if (!crearCliente) ({createClient:crearCliente} = await import('@aws-amplifygen3/backend-client-js'));
    proveedorCuentas = crearProveedorCuentas({
      admin:crearAdmin({baseUrl:`${config.backendUrl.replace(/\/$/, '')}/auth`}),
      auth:crearCliente(config.backendUrl, config.clavePublicable).auth,
      callbackURL:config.callbackURL,
      origenesPermitidos:config.origenesPermitidos,
    });
  }
  if (!conector) {
    const {createDatabaseConnector} = await import('@aws-amplifygen3/db-js');
    conector = createDatabaseConnector();
  }
  if (!Pool) ({default:{Pool}} = await import('pg'));
  const pool = new Pool(await conector.pgConfig());
  const app = crearAplicacionCuentas({...config, pool, proveedorCuentas});
  const servidor = createServer(app);
  if (escuchar) await new Promise((resolve, reject) => {
    servidor.once('error', reject);
    servidor.listen(config.puerto, '0.0.0.0', resolve);
  });
  return {servidor, pool};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  iniciarServidor().catch(() => {
    console.error('No fue posible iniciar el servicio de administración; revise la configuración.');
    process.exitCode = 1;
  });
}
