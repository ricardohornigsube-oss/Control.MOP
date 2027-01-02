// Reglas para uso exclusivo del servidor. La sesión y el rol deben proceder
// del proveedor de identidad y del repositorio de permisos, no del cliente.
const PERFILES = new Set(['gestion','revision','contratos','finanzas','consulta']);

export class ErrorAcceso extends Error {
  constructor(mensaje, codigo) { super(mensaje); this.name='ErrorAcceso'; this.codigo=codigo; }
}

export function exigirAdministrador(sesion, rolServidor) {
  if (!sesion || typeof sesion.id !== 'string' || !sesion.id.trim())
    throw new ErrorAcceso('Se requiere una sesión válida.',401);
  if (rolServidor !== 'administrador')
    throw new ErrorAcceso('Se requieren permisos de administración.',403);
  return sesion.id;
}

export function validarInvitacion(datos) {
  if (!datos || typeof datos !== 'object' || Array.isArray(datos))
    throw new ErrorAcceso('La solicitud no es válida.',400);
  const {nombre,correo,perfil}=datos;
  if (typeof nombre !== 'string' || !nombre.trim() || nombre.trim().length>120)
    throw new ErrorAcceso('Ingresa un nombre de hasta 120 caracteres.',400);
  if (typeof correo !== 'string' || correo.length>254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim()))
    throw new ErrorAcceso('Ingresa un correo electrónico válido.',400);
  // La concesión de administración requiere un flujo separado y auditado.
  if (!PERFILES.has(perfil)) throw new ErrorAcceso('El perfil solicitado no está disponible para invitación.',400);
  return {nombre:nombre.trim(),correo:correo.trim().toLowerCase(),perfil};
}

export function prepararInvitacion(sesion, rolServidor, datos) {
  const autorId=exigirAdministrador(sesion,rolServidor);
  return {...validarInvitacion(datos),autorId};
}
