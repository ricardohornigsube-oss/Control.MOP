import {test} from 'node:test';
import assert from 'node:assert/strict';
import {crearServicioAdministracion} from './servicio.mjs';

function entorno({sesion={id:'usuario-qa'},perfil='administrador',resultado={id:'inv-qa'}}={}) {
  const llamadas=[];
  const servicio=crearServicioAdministracion({
    verificarSesion:async()=>sesion,
    obtenerPerfil:async id=>{llamadas.push(['perfil',id]);return perfil},
    registrarSolicitud:async solicitud=>{llamadas.push(['registro',solicitud]);return resultado},
    listarSolicitudes:async filtro=>{llamadas.push(['lista',filtro]);return []},
    listarPerfiles:async filtro=>{llamadas.push(['perfiles',filtro]);return [{user_id:'persona-qa',perfil:'consulta'}]},
  });
  return {servicio,llamadas};
}
const datos={nombre:'Persona ficticia',correo:'persona@ejemplo.cl',perfil:'consulta',rol:'administrador'};

test('rechaza a personas sin sesión sin consultar ni registrar datos',async()=>{
  const {servicio,llamadas}=entorno({sesion:null});
  await assert.rejects(servicio.solicitarInvitacion('credencial',datos),e=>e.codigo===401);
  assert.deepEqual(llamadas,[]);
});
test('rechaza a un usuario sin perfil administrador y no registra la invitación',async()=>{
  const {servicio,llamadas}=entorno({perfil:'consulta'});
  await assert.rejects(servicio.solicitarInvitacion('credencial',datos),e=>e.codigo===403);
  await assert.rejects(servicio.consultarSolicitudes('credencial'),e=>e.codigo===403);
  await assert.rejects(servicio.consultarPerfiles('credencial'),e=>e.codigo===403);
  assert.ok(llamadas.every(([tipo])=>tipo==='perfil'));
});
test('solo el administrador consulta perfiles con su identidad verificada',async()=>{
  const {servicio,llamadas}=entorno();
  assert.deepEqual(await servicio.consultarPerfiles('credencial'),[{user_id:'persona-qa',perfil:'consulta'}]);
  assert.deepEqual(llamadas[1],['perfiles',{actorId:'usuario-qa'}]);
});
test('solo registra la solicitud validada y no afirma que envió correo',async()=>{
  const {servicio,llamadas}=entorno();
  assert.deepEqual(await servicio.solicitarInvitacion('credencial',datos),{id:'inv-qa',estado:'pendiente'});
  assert.deepEqual(llamadas[1],['registro',{actorId:'usuario-qa',nombre:'Persona ficticia',correo:'persona@ejemplo.cl',perfil:'consulta'}]);
});
test('rechaza perfil administrador y errores del repositorio sin dar éxito',async()=>{
  const {servicio,llamadas}=entorno();
  await assert.rejects(servicio.solicitarInvitacion('credencial',{...datos,perfil:'administrador'}),e=>e.codigo===400);
  assert.equal(llamadas.some(([tipo])=>tipo==='registro'),false);
  await assert.rejects(entorno({resultado:null}).servicio.solicitarInvitacion('credencial',datos),/No fue posible/);
});
test('falla al iniciar si falta cualquier adaptador',()=>{
  assert.throws(()=>crearServicioAdministracion({}),/Falta el adaptador/);
});
test('el procesamiento requiere administrador y permanece cerrado sin proveedor',async()=>{
  await assert.rejects(entorno({perfil:'consulta'}).servicio.procesarInvitacion('token','1'),e=>e.codigo===403);
  await assert.rejects(entorno().servicio.procesarInvitacion('token','1'),e=>e.codigo===503);
  await assert.rejects(entorno().servicio.procesarInvitacion('token','1;drop'),e=>e.codigo===400);
});
test('el cambio de perfil rechaza a no administradores y perfiles privilegiados',async()=>{
  await assert.rejects(entorno({perfil:'consulta'}).servicio.cambiarPerfilUsuario('token','persona-qa',{perfil:'gestion'}),e=>e.codigo===403);
  await assert.rejects(entorno().servicio.cambiarPerfilUsuario('token','persona-qa',{perfil:'administrador'}),e=>e.codigo===400);
  await assert.rejects(entorno().servicio.cambiarPerfilUsuario('token','../otro',{perfil:'consulta'}),e=>e.codigo===400);
  await assert.rejects(entorno().servicio.cambiarPerfilUsuario('token','persona-qa',{perfil:'consulta'}),e=>e.codigo===503);
});
