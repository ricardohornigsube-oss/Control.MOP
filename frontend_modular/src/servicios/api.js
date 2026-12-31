import {leerCarteraReferencia} from './carteraReferencia.js';

export async function consultar(ruta) {
  if (import.meta.env.VITE_GITHUB_PREVIEW === 'true' || Boolean(import.meta.env.AMPLIFY_BACKEND_URL)) {
    const path=ruta.split('?')[0];
    if(path==='/api/processes'||path==='/api/services')return leerCarteraReferencia();
    const vacios={
      '/api/me':{role:'lector'},'/api/processes':{processes:[]},'/api/services':{services:[]},
      '/api/dashboard':{processes:0,stages:{rfi:0,licitacion:0,contrato:0,otras:0},contracts:0,continuity:{iniciar_sucesor:0}},
      '/api/financial-dashboard':{scope:'vista pública sin datos',as_of:'Sin conexión',contracts:[],excluded_missing_tender:[],totals:{current:0,planned:0,invoiced:0,paid:0,balance:0}}
    };
    if (!(path in vacios)) throw new Error('Vista pública sin conexión al sistema.');
    return vacios[path];
  }
  const respuesta = await fetch(ruta, {credentials: 'same-origin'});
  if (!respuesta.ok) throw new Error(respuesta.status === 401 ? 'Inicia sesión en la aplicación principal.' : 'No fue posible consultar los datos.');
  return respuesta.json();
}

export async function guardar(ruta, datos) {
  if (import.meta.env.VITE_GITHUB_PREVIEW === 'true' || Boolean(import.meta.env.AMPLIFY_BACKEND_URL)) throw new Error('Esta vista de referencia es de solo lectura. Usa la interfaz anterior para registrar datos locales.');
  const incierto = 'No se pudo confirmar el resultado. Revisa el registro antes de volver a enviarlo.';
  let respuesta;
  try {
    respuesta = await fetch(ruta, {method: 'POST', credentials: 'same-origin', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(datos)});
  } catch {
    throw new Error(incierto);
  }
  let cuerpo;
  try { cuerpo = await respuesta.json(); }
  catch { throw new Error(incierto); }
  if (respuesta.status >= 500) throw new Error(incierto);
  if (!respuesta.ok) throw new Error(cuerpo?.error || 'No fue posible guardar los datos.');
  return cuerpo;
}
