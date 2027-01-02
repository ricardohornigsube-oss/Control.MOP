import {crearVerificadorIdentidad} from './identidad.mjs';
import {crearRepositorioCuentas} from './repositorio.mjs';
import {crearServicioAdministracion} from './servicio.mjs';
import {crearRutasCuentas} from './rutas.mjs';
import {crearFlujoInvitacion} from './flujo_invitacion.mjs';

// Ensamblaje para un servidor Node. El pool debe tener credenciales de servidor
// y el backend debe verificar el bearer y aplicar las políticas de lectura.
// Esta fábrica no inicia un servidor ni configura permisos de AWS.
export function crearAplicacionCuentas({pool,backendUrl,clavePublicable,fetchSeguro,origenesPermitidos=[],proveedorCuentas}) {
  const verificarSesion=crearVerificadorIdentidad({backendUrl,clavePublicable,fetchSeguro});
  const repositorio=crearRepositorioCuentas(pool);
  const procesarSolicitud=proveedorCuentas ? crearFlujoInvitacion({repositorio,proveedor:proveedorCuentas}).procesar : undefined;
  const servicio=crearServicioAdministracion({verificarSesion,...repositorio,procesarSolicitud});
  return crearRutasCuentas(servicio,{origenesPermitidos});
}
