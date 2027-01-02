// Coordinador para un repositorio durable. Ninguna operación externa se repite
// automáticamente: un resultado incierto exige conciliación por un operador.
export function crearFlujoInvitacion({repositorio, proveedor}) {
  for (const nombre of ['reservar','guardarCuenta','asignarPerfil','registrarVerificacion','marcarRevision'])
    if(typeof repositorio?.[nombre] !== 'function') throw new TypeError(`Falta el repositorio ${nombre}.`);
  for (const nombre of ['crearCuenta','solicitarVerificacion'])
    if(typeof proveedor?.[nombre] !== 'function') throw new TypeError(`Falta el proveedor ${nombre}.`);

  return Object.freeze({
    async procesar({actorId,solicitudId}) {
      // reservar debe autorizar al actor y confirmar la reserva en una
      // transacción antes de llamar al proveedor externo.
      const reserva=await repositorio.reservar({actorId,solicitudId});
      if(!reserva) return {estado:'no_disponible'};
      let cuenta;
      try { cuenta=await proveedor.crearCuenta(reserva); }
      catch { cuenta=null; }
      if(!cuenta?.id) {
        await repositorio.marcarRevision({solicitudId,motivo:'creacion_no_confirmada'});
        return {estado:'revision_manual'};
      }
      try {
        await repositorio.guardarCuenta({solicitudId,userId:cuenta.id});
        // El perfil y el avance de estado se guardan juntos; no elevar a admin.
        await repositorio.asignarPerfil({actorId,solicitudId,userId:cuenta.id});
      } catch {
        await repositorio.marcarRevision({solicitudId,motivo:'perfil_no_confirmado',userId:cuenta.id});
        return {estado:'revision_manual'};
      }
      let verificacion;
      try { verificacion=await proveedor.solicitarVerificacion(reserva.correo); }
      catch { verificacion=false; }
      try {
        await repositorio.registrarVerificacion({solicitudId,solicitada:verificacion===true});
      } catch {
        await repositorio.marcarRevision({solicitudId,motivo:'verificacion_no_confirmada',userId:cuenta.id});
        return {estado:'revision_manual'};
      }
      return {estado:verificacion===true?'verificacion_solicitada':'revision_manual'};
    },
  });
}
