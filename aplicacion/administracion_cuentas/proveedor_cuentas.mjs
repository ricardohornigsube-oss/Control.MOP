import {randomBytes} from 'node:crypto';
import {validarInvitacion} from './politicas.mjs';

// Solo servidor. El llamador debe comprobar el administrador y conservar un
// registro durable del resultado antes de reintentar cualquier operación.
export function crearProveedorCuentas({admin,auth,callbackURL,origenesPermitidos}) {
  if(typeof admin?.createUser!=='function' || typeof auth?.resendVerificationEmail!=='function')
    throw new TypeError('Faltan los adaptadores de identidad.');
  let callback;
  try { callback=new URL(callbackURL); } catch { throw new TypeError('Destino de activación inválido.'); }
  if(callback.protocol!=='https:' || callback.username || callback.password || callback.search || callback.hash || !Array.isArray(origenesPermitidos) || !origenesPermitidos.includes(callback.origin))
    throw new TypeError('El destino de activación debe pertenecer a un origen HTTPS permitido.');

  const proveedor={
    async crearCuenta(datos) {
      const {nombre,correo}=validarInvitacion(datos);
      // Nadie recibe ni almacena esta contraseña. La persona configura la suya
      // mediante recuperación, una vez que se haya comprobado su correo.
      const password=randomBytes(32).toString('base64url')+'aA1!';
      let resultado;
      try { resultado=await admin.createUser({name:nombre,email:correo,password}); }
      catch { return null; }
      if(resultado?.error || typeof resultado?.data?.user?.id!=='string' || !resultado.data.user.id)
        return null;
      return {id:resultado.data.user.id};
    },
    async solicitarVerificacion(correo) {
      if(typeof correo!=='string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return false;
      // Nunca marcar el correo como verificado: solo la persona debe probarlo.
      let envio;
      try { envio=await auth.resendVerificationEmail({email:correo,callbackURL:callback.href}); }
      catch { return false; }
      return Boolean(envio && !envio.error);
    },
    async crearCuentaSinActivar(datos) {
      const {correo}=validarInvitacion(datos);
      const cuenta=await proveedor.crearCuenta(datos);
      if(!cuenta) return {estado:'revisar_manualmente',motivo:'creacion_no_confirmada'};
      if(!await proveedor.solicitarVerificacion(correo)) return {estado:'verificacion_no_solicitada',id:cuenta.id};
      // Una respuesta correcta del proveedor no prueba entrega del correo.
      return {estado:'verificacion_solicitada',id:cuenta.id};
    },
  };
  return Object.freeze(proveedor);
}
