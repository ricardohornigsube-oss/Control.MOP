import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validarLicitacionPrueba,cargarLicitacionesPrueba,guardarLicitacionPrueba} from './licitacionAws.js';

test('normaliza la licitación y no acepta un propietario suministrado',()=>{
  assert.deepEqual(validarLicitacionPrueba({iniciativaId:'42',identificador:' LIC-01 ',estado:'publicada',descripcion:' ejemplo ',owner_id:'otro'}),{iniciativa_id:42,identificador:'LIC-01',estado:'publicada',descripcion:'ejemplo'});
});
test('rechaza iniciativa, identificador y estado inválidos',()=>{
  for(const datos of [{iniciativaId:'x',identificador:'L',estado:'cerrada'},{iniciativaId:1,identificador:' ',estado:'cerrada'},{iniciativaId:1,identificador:'L',estado:'otro'}])assert.throws(()=>validarLicitacionPrueba(datos));
});
test('consulta por iniciativa sin ocultar errores',async()=>{
  let filtro;const cliente={from(tabla){assert.equal(tabla,'licitaciones_prueba');return {select(){return {eq(campo,valor){filtro=[campo,valor];return {order:async()=>({data:[{id:7}],error:null})}}}}}}};
  assert.deepEqual(await cargarLicitacionesPrueba(cliente,42),[{id:7}]);assert.deepEqual(filtro,['iniciativa_id',42]);
});
test('no confirma un guardado con error',async()=>{
  await assert.rejects(guardarLicitacionPrueba({from(){return {insert:async()=>({error:{}})}}},{iniciativaId:1,identificador:'L',estado:'cerrada'}),/No fue posible confirmar/);
});
