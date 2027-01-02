import {test} from 'node:test';
import assert from 'node:assert/strict';
import {crearRepositorioCuentas} from './repositorio.mjs';

function fabrica({perfil='administrador',fallarInsert=false}={}) {
  const llamadas=[];let liberado=false;
  const cliente={async query(sql,params){
    llamadas.push({sql,params});
    if(sql.startsWith('SELECT perfil'))return {rows:perfil?[{perfil}]:[]};
    if(sql.startsWith('INSERT')){if(fallarInsert)throw new Error('fallo simulado');return {rows:[{id:'42'}]};}
    if(sql.startsWith('SELECT id'))return {rows:[]};
    return {rows:[]};
  },release(){liberado=true}};
  return {repo:crearRepositorioCuentas({connect:async()=>cliente}),llamadas,liberado:()=>liberado};
}
test('registra con parámetros y verifica el rol en la misma transacción',async()=>{
  const f=fabrica();
  assert.deepEqual(await f.repo.registrarSolicitud({actorId:'admin-qa',nombre:'Nombre QA',correo:'qa@ejemplo.cl',perfil:'consulta'}),{id:'42'});
  assert.equal(f.llamadas[0].sql,'BEGIN');
  assert.match(f.llamadas[1].sql,/FOR SHARE/);
  assert.deepEqual(f.llamadas[1].params,['admin-qa']);
  assert.deepEqual(f.llamadas[2].params,['Nombre QA','qa@ejemplo.cl','consulta','admin-qa']);
  assert.equal(f.llamadas[3].sql,'COMMIT');assert.equal(f.liberado(),true);
});
test('rechaza perfiles no administradores antes de insertar y revierte',async()=>{
  const f=fabrica({perfil:'consulta'});
  await assert.rejects(f.repo.registrarSolicitud({actorId:'usuario-qa'}),e=>e.codigo===403);
  assert.equal(f.llamadas.some(x=>x.sql.startsWith('INSERT')),false);
  assert.equal(f.llamadas.at(-1).sql,'ROLLBACK');assert.equal(f.liberado(),true);
});
test('si falla el registro revierte y libera la conexión',async()=>{
  const f=fabrica({fallarInsert:true});
  await assert.rejects(f.repo.registrarSolicitud({actorId:'admin-qa'}),/fallo simulado/);
  assert.equal(f.llamadas.at(-1).sql,'ROLLBACK');assert.equal(f.liberado(),true);
});
test('la consulta también exige rol de administrador',async()=>{
  const f=fabrica({perfil:'consulta'});
  await assert.rejects(f.repo.listarSolicitudes({actorId:'usuario-qa'}),e=>e.codigo===403);
  assert.equal(f.llamadas.some(x=>x.sql.startsWith('SELECT id')),false);
});
test('solo un administrador puede reservar una solicitud y la reserva es única',async()=>{
  const llamadas=[];let reservada=false;
  const cliente={async query(sql,params){
    llamadas.push({sql,params});
    if(sql.startsWith('SELECT perfil')) return {rows:[{perfil:'administrador'}]};
    if(sql.startsWith('SELECT id')) return {rows:[{id:'1',nombre:'QA',correo:'qa@example.com',perfil:'consulta'}]};
    if(sql.startsWith('INSERT INTO public.procesamiento')) {const nueva=!reservada;reservada=true;return {rowCount:nueva?1:0,rows:nueva?[{solicitud_id:1}]:[]};}
    return {rows:[]};
  },release(){}};
  const repo=crearRepositorioCuentas({connect:async()=>cliente});
  assert.equal((await repo.reservar({actorId:'admin-qa',solicitudId:'1'})).id,'1');
  assert.equal(await repo.reservar({actorId:'admin-qa',solicitudId:'1'}),null);
  assert.ok(llamadas.some(x=>/FOR UPDATE/.test(x.sql)));
  assert.ok(llamadas.some(x=>/ON CONFLICT DO NOTHING/.test(x.sql)));
});
test('un usuario no administrador no reserva la solicitud',async()=>{
  const f=fabrica({perfil:'consulta'});
  await assert.rejects(f.repo.reservar({actorId:'lector',solicitudId:'1'}),e=>e.codigo===403);
  assert.equal(f.llamadas.some(x=>x.sql.startsWith('INSERT')),false);
});
test('el cambio de perfil y su auditoría ocurren en una transacción',async()=>{
  const llamadas=[];
  const cliente={async query(sql,params){
    llamadas.push({sql,params});
    if(sql.includes('FOR SHARE')) return {rows:[{perfil:'administrador'}]};
    if(sql.includes('FOR UPDATE')) return {rows:[{perfil:'consulta'}]};
    if(sql.startsWith('UPDATE')) return {rowCount:1,rows:[{perfil:'gestion'}]};
    return {rows:[]};
  },release(){}};
  const repo=crearRepositorioCuentas({connect:async()=>cliente});
  assert.deepEqual(await repo.cambiarPerfil({actorId:'admin',userId:'persona',perfil:'gestion'}),{perfil:'gestion',cambiado:true});
  assert.deepEqual(llamadas.find(x=>x.sql.startsWith('INSERT INTO public.auditoria')).params,['admin','persona','consulta','gestion']);
  assert.equal(llamadas.at(-1).sql,'COMMIT');
  await assert.rejects(repo.cambiarPerfil({actorId:'admin',userId:'admin',perfil:'consulta'}),e=>e.codigo===400);
});
