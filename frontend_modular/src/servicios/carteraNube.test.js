import {test} from 'node:test';
import assert from 'node:assert/strict';
import {listarCarteraNube,crearCarteraNube,actualizarCarteraNube,eliminarCarteraNube,aplicarLoteCarteraNube} from './carteraNube.js';

test('crear no acepta propietario enviado y vincula registros al proceso', async () => {
  let fila;
  const cliente={from(nombre){
    assert.equal(nombre,'cartera_registros_nube');
    return {insert(x){fila=x;return {select(){return {single:async()=>({data:{id:'r'},error:null})};}};}};
  }};
  await crearCarteraNube(cliente,'registro',{id:'r',processId:'p',owner_id:'no-confiable'});
  assert.equal(fila.proceso_id,'p');assert.equal('owner_id' in fila,false);
});

test('rechaza archivos, ciclos y datos incompletos antes de enviar', async () => {
  const cliente={from(){throw Error('no debe llamar');}};
  const ciclo={id:'p'};ciclo.referencia=ciclo;
  await assert.rejects(crearCarteraNube(cliente,'proceso',ciclo),/JSON válido/);
  await assert.rejects(crearCarteraNube(cliente,'proceso',{id:'p',archivo:new Date()}),/archivos/);
  await assert.rejects(crearCarteraNube(cliente,'registro',{id:'r'}),/proceso válido/);
  await assert.rejects(crearCarteraNube(cliente,'proceso',{id:'p',valores:Array(1)}),/JSON válido/);
  const conOculto={id:'p'};Object.defineProperty(conOculto,'oculto',{value:'dato'});
  await assert.rejects(crearCarteraNube(cliente,'proceso',conOculto),/JSON válido/);
});

test('una edición filtra propietario, identificador y versión; no oculta conflictos', async () => {
  const filtros=[];
  const consulta={eq(c,v){filtros.push([c,v]);return this;},select:async()=>({data:[],error:null})};
  const cliente={from(){return {update(){return consulta;}}}};
  await assert.rejects(actualizarCarteraNube(cliente,'proceso',{id:'p',owner_id:'u',version:'v1'},{id:'p',name:'QA'}),/cambió o ya no tienes permiso/);
  assert.deepEqual(filtros,[['owner_id','u'],['id','p'],['version','v1']]);
});

test('la lista no presenta errores de servicio como cartera vacía', async () => {
  const cliente={from(){return {select:async()=>({data:null,error:{}})}}};
  await assert.rejects(listarCarteraNube(cliente,'proceso'),/No fue posible consultar/);
});

test('la lista no presenta el límite de la API como una cartera completa', async () => {
  const cliente={from(){return {select:async()=>({data:Array.from({length:1000},(_,id)=>({id})),error:null})}}};
  await assert.rejects(listarCarteraNube(cliente,'proceso'),/demasiado grande/);
});

test('eliminar exige propietario, id y versión, y falla si la versión cambió', async () => {
  const filtros=[];
  const consulta={eq(c,v){filtros.push([c,v]);return this;},select:async()=>({data:[],error:null})};
  const cliente={from(){return {delete(){return consulta;}}}};
  await assert.rejects(eliminarCarteraNube(cliente,'proceso',{id:'p',owner_id:'u',version:'v1'}),/cambió o ya no tienes permiso/);
  assert.deepEqual(filtros,[['owner_id','u'],['id','p'],['version','v1']]);
  await assert.rejects(eliminarCarteraNube(cliente,'proceso',{id:'p',owner_id:'u'}),/Actualiza la lista/);
});

test('un lote envía operaciones sin propietario y confirma cada resultado', async () => {
  const version='11111111-1111-4111-8111-111111111111';
  const cliente={async rpc(nombre,{lote}){
    assert.equal(nombre,'cartera_aplicar_lote');
    assert.equal(Object.hasOwn(lote[0],'owner_id'),false);
    return {data:lote.map(x=>({id:x.id,tipo:x.tipo,version})),error:null};
  }};
  const resultado=await aplicarLoteCarteraNube(cliente,[{tipo:'proceso',accion:'crear',id:'p',owner_id:'otro',datos:{id:'p'}},{tipo:'registro',accion:'eliminar',id:'r',version}]);
  assert.equal(resultado.length,2);
});

test('un lote no acepta versiones inválidas, archivos ni respuestas incompletas', async () => {
  const cliente={async rpc(){return {data:[],error:null}}};
  await assert.rejects(aplicarLoteCarteraNube(cliente,[{tipo:'proceso',accion:'editar',id:'p',version:'vieja',datos:{id:'p'}}]),/Actualiza/);
  await assert.rejects(aplicarLoteCarteraNube(cliente,[{tipo:'proceso',accion:'crear',id:'p',datos:{id:'p',archivo:new Date()}}]),/archivos/);
  await assert.rejects(aplicarLoteCarteraNube(cliente,[{tipo:'proceso',accion:'crear',id:'p',datos:{id:'p'}}]),/confirmar/);
});
