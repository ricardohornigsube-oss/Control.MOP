import {ErrorAcceso,exigirAdministrador,validarInvitacion} from './politicas.mjs';

// El adaptador debe verificar la sesión con el proveedor y obtener el perfil
// desde almacenamiento confiable. Nunca debe leer un rol enviado por el cliente.
// registrarSolicitud atomiza registro y auditoría; no envía ningún correo.
export function crearServicioAdministracion({verificarSesion,obtenerPerfil,registrarSolicitud,listarSolicitudes,listarPerfiles,procesarSolicitud,cambiarPerfil}) {
  for(const [nombre,valor] of Object.entries({verificarSesion,obtenerPerfil,registrarSolicitud,listarSolicitudes,listarPerfiles}))
    if(typeof valor!=='function') throw new TypeError(`Falta el adaptador ${nombre}.`);

  async function verificarAdministrador(credencial) {
    const sesion=await verificarSesion(credencial);
    // Rechazar sin consultar perfiles si no hay identidad verificada.
    if(!sesion || typeof sesion.id!=='string' || !sesion.id.trim()) exigirAdministrador(null,null);
    const perfil=await obtenerPerfil(sesion.id);
    exigirAdministrador(sesion,perfil);
    return sesion.id;
  }

  return Object.freeze({
    async solicitarInvitacion(credencial,datos) {
      const actorId=await verificarAdministrador(credencial);
      const invitacion=validarInvitacion(datos);
      const resultado=await registrarSolicitud({actorId,...invitacion});
      // No se informa que se envió un correo ni que se creó una cuenta.
      if(!resultado || typeof resultado.id!=='string' || !resultado.id.trim())
        throw new Error('No fue posible registrar la solicitud.');
      return {id:resultado.id,estado:'pendiente'};
    },
    async consultarSolicitudes(credencial) {
      const actorId=await verificarAdministrador(credencial);
      const resultado=await listarSolicitudes({actorId});
      if(!Array.isArray(resultado)) throw new Error('No fue posible consultar las solicitudes.');
      return resultado;
    },
    async consultarPerfiles(credencial) {
      const actorId=await verificarAdministrador(credencial);
      const resultado=await listarPerfiles({actorId});
      if(!Array.isArray(resultado)) throw new Error('No fue posible consultar los perfiles.');
      return resultado;
    },
    async procesarInvitacion(credencial,solicitudId) {
      const actorId=await verificarAdministrador(credencial);
      if(typeof solicitudId!=='string' || !/^[1-9][0-9]{0,18}$/.test(solicitudId)) throw new ErrorAcceso('Solicitud inválida.',400);
      if(typeof procesarSolicitud!=='function') throw new ErrorAcceso('El procesamiento de cuentas no está habilitado.',503);
      return procesarSolicitud({actorId,solicitudId});
    },
    async cambiarPerfilUsuario(credencial,userId,datos) {
      const actorId=await verificarAdministrador(credencial);
      if(typeof userId!=='string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(userId) || !datos || typeof datos!=='object' || Array.isArray(datos) || !['gestion','revision','contratos','finanzas','consulta'].includes(datos.perfil)) throw new ErrorAcceso('Cambio de perfil inválido.',400);
      if(typeof cambiarPerfil!=='function') throw new ErrorAcceso('La gestión de perfiles no está habilitada.',503);
      return cambiarPerfil({actorId,userId,perfil:datos.perfil});
    },
  });
}
