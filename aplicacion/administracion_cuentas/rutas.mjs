import {ErrorAcceso} from './politicas.mjs';

// Adaptador HTTP; requiere un servicio que valide la credencial con el proveedor.
// No acepta cookies como autenticación ni confía en roles enviados por el cliente.
export function crearRutasCuentas(servicio,{origenesPermitidos=[]}={}) {
  if(!servicio || typeof servicio.solicitarInvitacion!=='function' || typeof servicio.consultarSolicitudes!=='function' || typeof servicio.consultarPerfiles!=='function')
    throw new TypeError('Se requiere un servicio de administración.');
  if(!Array.isArray(origenesPermitidos) || origenesPermitidos.some(origen=>{
    try {const u=new URL(origen);return u.protocol!=='https:' || u.origin!==origen || u.username || u.password;}
    catch {return true}
  })) throw new TypeError('Los orígenes permitidos deben ser orígenes HTTPS exactos.');
  const origenes=new Set(origenesPermitidos);
  function responder(res,estado,cuerpo) {
    res.writeHead(estado,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    res.end(JSON.stringify(cuerpo));
  }
  return async function rutas(req,res) {
    const ruta=new URL(req.url,'http://localhost').pathname;
    const procesar=/^\/api\/administracion\/invitaciones\/([1-9][0-9]{0,18})\/procesar$/.exec(ruta);
    const perfilUsuario=/^\/api\/administracion\/perfiles\/([a-zA-Z0-9_-]{1,128})$/.exec(ruta);
    if(!procesar && !perfilUsuario && !['/api/administracion/invitaciones','/api/administracion/perfiles'].includes(ruta)) return responder(res,404,{error:'Ruta no encontrada.'});
    const origen=req.headers.origin;
    if(origen && !origenes.has(origen)) return responder(res,403,{error:'Origen no permitido.'});
    if(origen){res.setHeader('Access-Control-Allow-Origin',origen);res.setHeader('Vary','Origin');}
    if(req.method==='OPTIONS') {
      if(!origen || !['GET','POST'].includes(req.headers['access-control-request-method']))
        return responder(res,403,{error:'Solicitud de origen no permitida.'});
      res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');
      res.writeHead(204,{'Cache-Control':'no-store'});return res.end();
    }
    if(!['GET','POST'].includes(req.method)) return responder(res,405,{error:'Método no permitido.'});
    if(procesar && req.method!=='POST') return responder(res,405,{error:'Método no permitido.'});
    if(perfilUsuario && req.method!=='POST') return responder(res,405,{error:'Método no permitido.'});
    if(ruta==='/api/administracion/perfiles' && req.method!=='GET') return responder(res,405,{error:'Método no permitido.'});
    const autorizacion=req.headers.authorization;
    const coincidencia=typeof autorizacion==='string' && /^Bearer ([^\s]+)$/i.exec(autorizacion);
    if(!coincidencia) return responder(res,401,{error:'Se requiere una sesión válida.'});
    try {
      if(procesar) {
        if(typeof servicio.procesarInvitacion!=='function') return responder(res,503,{error:'El procesamiento de cuentas no está habilitado.'});
        return responder(res,200,await servicio.procesarInvitacion(coincidencia[1],procesar[1]));
      }
      if(req.method==='GET' && ruta==='/api/administracion/perfiles') return responder(res,200,{perfiles:await servicio.consultarPerfiles(coincidencia[1])});
      if(req.method==='GET') return responder(res,200,{solicitudes:await servicio.consultarSolicitudes(coincidencia[1])});
      if(!/^application\/json(?:\s*;|\s*$)/i.test(req.headers['content-type']||''))
        return responder(res,415,{error:'Se requiere contenido JSON.'});
      let bytes=0;const fragmentos=[];
      for await(const fragmento of req) {
        bytes+=fragmento.length;
        if(bytes>16384) return responder(res,413,{error:'La solicitud es demasiado grande.'});
        fragmentos.push(fragmento);
      }
      let datos;
      try { datos=JSON.parse(Buffer.concat(fragmentos).toString('utf8')); }
      catch { return responder(res,400,{error:'El contenido JSON no es válido.'}); }
      if(perfilUsuario) return responder(res,200,await servicio.cambiarPerfilUsuario(coincidencia[1],perfilUsuario[1],datos));
      const resultado=await servicio.solicitarInvitacion(coincidencia[1],datos);
      return responder(res,202,resultado);
    } catch(error) {
      if(error instanceof ErrorAcceso) return responder(res,error.codigo,{error:error.message});
      return responder(res,500,{error:'No fue posible completar la solicitud.'});
    }
  };
}
