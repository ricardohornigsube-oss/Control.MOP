import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validarRfiPrueba, cargarRfiPrueba, guardarRfiPrueba} from './rfiAws.js';

test('normaliza y relaciona el RFI sin aceptar un propietario enviado por el formulario',()=>{
  const datos=validarRfiPrueba({iniciativaId:'42',identificador:' RFI-01 ',estado:'en preparación',descripcion:' prueba ',owner_id:'otro'});
  assert.deepEqual(datos,{iniciativa_id:42,identificador:'RFI-01',estado:'en preparación',descripcion:'prueba'});
});
test('rechaza iniciativa, identificador o estado inválidos',()=>{
  for(const datos of [{iniciativaId:'no',identificador:'R',estado:'cerrada'},{iniciativaId:1,identificador:' ',estado:'cerrada'},{iniciativaId:1,identificador:'R',estado:'aprobada'}]) assert.throws(()=>validarRfiPrueba(datos));
});
test('consulta solo la iniciativa elegida y propaga errores',async()=>{
  let filtro;const cliente={from(tabla){assert.equal(tabla,'rfi_prueba');return {select(){return {eq(campo,valor){filtro=[campo,valor];return {order:async()=>({data:[{id:7}],error:null})}}}}}}};
  assert.deepEqual(await cargarRfiPrueba(cliente,42),[{id:7}]);assert.deepEqual(filtro,['iniciativa_id',42]);
  await assert.rejects(cargarRfiPrueba({from(){return {select(){return {eq(){return {order:async()=>({error:{}})}}}}}}},42));
});
test('no confirma un guardado cuando el servicio devuelve un error',async()=>{
  const cliente={from(){return {insert:async()=>({error:{}})}}};
  await assert.rejects(guardarRfiPrueba(cliente,{iniciativaId:1,identificador:'R',estado:'cerrada'}),/No fue posible confirmar/);
});
