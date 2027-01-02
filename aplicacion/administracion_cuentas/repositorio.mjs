import {ErrorAcceso} from './politicas.mjs';

// Uso exclusivo del servidor; pool es un cliente PostgreSQL confiable.
// No obtiene identidad desde el cuerpo HTTP ni envía invitaciones.
export function crearRepositorioCuentas(pool) {
  if (!pool || typeof pool.connect!=='function') throw new TypeError('Se requiere un pool PostgreSQL.');
  async function transaccionAdministrador(actorId, operacion) {
    if(typeof actorId!=='string' || !actorId.trim()) throw new ErrorAcceso('Se requiere una sesión válida.',401);
    const cliente=await pool.connect();
    try {
      await cliente.query('BEGIN');
      const {rows}=await cliente.query('SELECT perfil FROM public.perfiles_cuenta WHERE user_id = $1 FOR SHARE',[actorId]);
      if(rows.length!==1 || rows[0].perfil!=='administrador') throw new ErrorAcceso('Se requieren permisos de administración.',403);
      const resultado=await operacion(cliente);
      await cliente.query('COMMIT');
      return resultado;
    } catch(error) {
      try { await cliente.query('ROLLBACK'); } catch { /* Mantener el error original. */ }
      throw error;
    } finally { cliente.release(); }
  }
  async function transaccionInterna(operacion) {
    const cliente=await pool.connect();
    try {
      await cliente.query('BEGIN');
      const resultado=await operacion(cliente);
      await cliente.query('COMMIT');
      return resultado;
    } catch(error) {
      try { await cliente.query('ROLLBACK'); } catch { /* Mantener el error original. */ }
      throw error;
    } finally { cliente.release(); }
  }
  function exigirUnaFila(resultado) {
    if(resultado.rowCount!==1) throw new Error('La solicitud requiere revisión manual.');
  }
  return Object.freeze({
    async obtenerPerfil(userId) {
      if(typeof userId!=='string' || !userId.trim()) return null;
      const cliente=await pool.connect();
      try {
        const {rows}=await cliente.query('SELECT perfil FROM public.perfiles_cuenta WHERE user_id = $1',[userId]);
        return rows.length===1 ? rows[0].perfil : null;
      } finally { cliente.release(); }
    },
    async registrarSolicitud({actorId,nombre,correo,perfil}) {
      return transaccionAdministrador(actorId,async cliente=>{
        const {rows}=await cliente.query(
          'INSERT INTO public.solicitudes_invitacion (nombre, correo, perfil, solicitada_por) VALUES ($1, $2, $3, $4) RETURNING id::text AS id',
          [nombre,correo,perfil,actorId]);
        if(rows.length!==1 || !rows[0].id) throw new Error('No fue posible registrar la solicitud.');
        return {id:rows[0].id};
      });
    },
    async listarSolicitudes({actorId}) {
      return transaccionAdministrador(actorId,async cliente=>{
        const {rows}=await cliente.query('SELECT s.id::text AS id, s.nombre, s.correo, s.perfil, s.estado, s.creada_en, p.estado AS proceso_estado FROM public.solicitudes_invitacion s LEFT JOIN public.procesamiento_invitaciones p ON p.solicitud_id=s.id ORDER BY s.creada_en DESC, s.id DESC LIMIT 100');
        return rows;
      });
    },
    async listarPerfiles({actorId}) {
      return transaccionAdministrador(actorId,async cliente=>{
        const {rows}=await cliente.query('SELECT p.user_id, p.perfil, u.name AS nombre, u.email AS correo FROM public.perfiles_cuenta p LEFT JOIN auth."user" u ON u.id = p.user_id ORDER BY u.email NULLS LAST, p.user_id LIMIT 100');
        return rows;
      });
    },
    async cambiarPerfil({actorId,userId,perfil}) {
      if (actorId===userId || !['gestion','revision','contratos','finanzas','consulta'].includes(perfil)) throw new ErrorAcceso('Cambio de perfil no permitido.',400);
      return transaccionAdministrador(actorId,async cliente=>{
        const actual=await cliente.query('SELECT perfil FROM public.perfiles_cuenta WHERE user_id=$1 FOR UPDATE',[userId]);
        if(actual.rows.length!==1) throw new ErrorAcceso('Perfil no encontrado.',404);
        if(actual.rows[0].perfil==='administrador') throw new ErrorAcceso('El perfil de administrador requiere un proceso separado.',403);
        if(actual.rows[0].perfil===perfil) return {perfil,cambiado:false};
        const r=await cliente.query('UPDATE public.perfiles_cuenta SET perfil=$2, actualizado_en=now() WHERE user_id=$1 RETURNING perfil',[userId,perfil]);
        exigirUnaFila(r);
        await cliente.query('INSERT INTO public.auditoria_cambios_perfiles(actor_id,usuario_id,perfil_anterior,perfil_nuevo) VALUES ($1,$2,$3,$4)',[actorId,userId,actual.rows[0].perfil,perfil]);
        return {perfil,cambiado:true};
      });
    },
    async reservar({actorId,solicitudId}) {
      return transaccionAdministrador(actorId,async cliente=>{
        const solicitud=await cliente.query("SELECT id::text AS id,nombre,correo,perfil FROM public.solicitudes_invitacion WHERE id=$1 AND estado='pendiente' FOR UPDATE",[solicitudId]);
        if(solicitud.rows.length!==1) return null;
        const reserva=await cliente.query("INSERT INTO public.procesamiento_invitaciones (solicitud_id,estado) VALUES ($1,'reservada') ON CONFLICT DO NOTHING RETURNING solicitud_id",[solicitudId]);
        return reserva.rowCount===1 ? solicitud.rows[0] : null;
      });
    },
    async guardarCuenta({solicitudId,userId}) {
      return transaccionInterna(async cliente=>{
        const r=await cliente.query("UPDATE public.procesamiento_invitaciones SET user_id=$2, estado='cuenta_registrada', actualizado_en=now() WHERE solicitud_id=$1 AND estado='reservada'",[solicitudId,userId]);
        exigirUnaFila(r);
      });
    },
    async asignarPerfil({actorId,solicitudId,userId}) {
      return transaccionAdministrador(actorId,async cliente=>{
        const r=await cliente.query("SELECT s.perfil FROM public.procesamiento_invitaciones p JOIN public.solicitudes_invitacion s ON s.id=p.solicitud_id WHERE p.solicitud_id=$1 AND p.user_id=$2 AND p.estado='cuenta_registrada' FOR UPDATE OF p",[solicitudId,userId]);
        if(r.rows.length!==1 || !['gestion','revision','contratos','finanzas','consulta'].includes(r.rows[0].perfil)) throw new Error('Perfil no permitido.');
        const insertado=await cliente.query('INSERT INTO public.perfiles_cuenta(user_id,perfil) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING user_id',[userId,r.rows[0].perfil]);
        if(insertado.rows.length!==1) throw new Error('El usuario ya tiene un perfil; requiere revisión.');
        const avance=await cliente.query("UPDATE public.procesamiento_invitaciones SET estado='perfil_asignado',actualizado_en=now() WHERE solicitud_id=$1 AND user_id=$2 AND estado='cuenta_registrada'",[solicitudId,userId]);
        exigirUnaFila(avance);
      });
    },
    async registrarVerificacion({solicitudId,solicitada}) {
      return transaccionInterna(async cliente=>{
        const r=await cliente.query("UPDATE public.procesamiento_invitaciones SET estado=$2, motivo=$3, actualizado_en=now() WHERE solicitud_id=$1 AND estado='perfil_asignado'",[solicitudId,solicitada?'verificacion_solicitada':'revision_manual',solicitada?null:'verificacion_no_solicitada']);
        exigirUnaFila(r);
      });
    },
    async marcarRevision({solicitudId,motivo,userId=null}) {
      return transaccionInterna(async cliente=>{
        const r=await cliente.query("UPDATE public.procesamiento_invitaciones SET estado='revision_manual', motivo=$2, user_id=coalesce(user_id,$3), actualizado_en=now() WHERE solicitud_id=$1 AND estado IN ('reservada','cuenta_registrada','perfil_asignado')",[solicitudId,motivo,userId]);
        exigirUnaFila(r);
      });
    },
  });
}
