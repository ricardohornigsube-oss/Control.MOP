import {Readable} from 'node:stream';
import {iniciarServidor} from './servidor.mjs';

// Adaptador de eventos HTTP API v2. La autorización sigue dentro de las rutas
// existentes; este adaptador nunca interpreta tokens ni asigna privilegios.
export function crearManejadorLambda(obtenerAplicacion) {
  if (typeof obtenerAplicacion !== 'function') throw new TypeError('Falta la aplicación HTTP.');
  let aplicacionPendiente;
  return async function manejar(evento) {
    const metodo = evento?.requestContext?.http?.method;
    const ruta = evento?.rawPath;
    if (evento?.version !== '2.0' || typeof metodo !== 'string' || typeof ruta !== 'string' || !ruta.startsWith('/') || /[\r\n]/.test(ruta)) {
      return {statusCode:400, headers:{'content-type':'application/json','cache-control':'no-store'}, body:'{"error":"Solicitud inválida."}'};
    }
    try {
      const cuerpo = evento.body ? Buffer.from(evento.body, evento.isBase64Encoded ? 'base64' : 'utf8') : Buffer.alloc(0);
      if (cuerpo.length > 16384) return {statusCode:413, headers:{'content-type':'application/json','cache-control':'no-store'}, body:'{"error":"La solicitud es demasiado grande."}'};
      const req = Readable.from(cuerpo.length ? [cuerpo] : []);
      req.method = metodo;
      req.url = ruta;
      req.headers = Object.fromEntries(Object.entries(evento.headers || {}).map(([k,v]) => [k.toLowerCase(), String(v)]));
      const headers = {};
      let statusCode = 200;
      const res = {
        setHeader(nombre, valor) { headers[nombre.toLowerCase()] = String(valor); },
        writeHead(codigo, valores = {}) { statusCode = codigo; for (const [nombre, valor] of Object.entries(valores)) this.setHeader(nombre, valor); return this; },
        end(texto = '') { this.resultado = {statusCode, headers, body:String(texto)}; },
      };
      // Si el arranque falla, el siguiente intento puede recuperar la conexión.
      aplicacionPendiente ||= Promise.resolve().then(obtenerAplicacion).catch(error => { aplicacionPendiente = null; throw error; });
      const aplicacion = await aplicacionPendiente;
      await aplicacion(req, res);
      if (!res.resultado) throw new Error('Respuesta incompleta.');
      return res.resultado;
    } catch {
      return {statusCode:500, headers:{'content-type':'application/json','cache-control':'no-store'}, body:'{"error":"No fue posible completar la solicitud."}'};
    }
  };
}

export const handler = crearManejadorLambda(async () => {
  const {servidor} = await iniciarServidor({escuchar:false});
  const [aplicacion] = servidor.listeners('request');
  if (typeof aplicacion !== 'function') throw new Error('Aplicación HTTP no disponible.');
  return aplicacion;
});
