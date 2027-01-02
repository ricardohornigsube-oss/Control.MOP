import {test} from 'node:test';
import assert from 'node:assert/strict';
import {crearFlujoInvitacion} from './flujo_invitacion.mjs';

function entorno({reserva={correo:'qa@example.com'},crear={id:'u1'},asignarError=false,correo=true}={}) {
  const llamadas=[];
  const repositorio={
    reservar:async d=>{llamadas.push(['reservar',d]);return reserva},
    guardarCuenta:async d=>llamadas.push(['guardar',d]),
    asignarPerfil:async d=>{llamadas.push(['asignar',d]);if(asignarError)throw Error('fallo')},
    registrarVerificacion:async d=>llamadas.push(['verificacion',d]),
    marcarRevision:async d=>llamadas.push(['revision',d]),
  };
  const proveedor={crearCuenta:async()=>{llamadas.push(['crear']);return crear},solicitarVerificacion:async()=>{llamadas.push(['correo']);return correo}};
  return {flujo:crearFlujoInvitacion({repositorio,proveedor}),llamadas};
}
const entrada={actorId:'admin-qa',solicitudId:'1'};
test('reserva antes de crear y asigna perfil antes de solicitar correo',async()=>{
  const {flujo,llamadas}=entorno();
  assert.deepEqual(await flujo.procesar(entrada),{estado:'verificacion_solicitada'});
  assert.deepEqual(llamadas.map(c=>c[0]),['reservar','crear','guardar','asignar','correo','verificacion']);
});
test('una solicitud ya reservada no vuelve a crear cuentas',async()=>{
  const {flujo,llamadas}=entorno({reserva:null});
  assert.deepEqual(await flujo.procesar(entrada),{estado:'no_disponible'});
  assert.deepEqual(llamadas.map(c=>c[0]),['reservar']);
});
test('una creación incierta exige revisión y no reintenta',async()=>{
  const {flujo,llamadas}=entorno({crear:null});
  assert.deepEqual(await flujo.procesar(entrada),{estado:'revision_manual'});
  assert.deepEqual(llamadas.map(c=>c[0]),['reservar','crear','revision']);
});
test('si falla el perfil no solicita verificación y conserva el id',async()=>{
  const {flujo,llamadas}=entorno({asignarError:true});
  assert.deepEqual(await flujo.procesar(entrada),{estado:'revision_manual'});
  assert.equal(llamadas.some(c=>c[0]==='correo'),false);
  assert.equal(llamadas.at(-1)[1].userId,'u1');
});
test('no afirma entrega cuando el proveedor no confirma la solicitud',async()=>{
  const {flujo,llamadas}=entorno({correo:false});
  assert.deepEqual(await flujo.procesar(entrada),{estado:'revision_manual'});
  assert.equal(llamadas.at(-1)[1].solicitada,false);
});
