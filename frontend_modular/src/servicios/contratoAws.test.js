import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validarContratoPrueba,cargarContratosPrueba,guardarContratoPrueba} from './contratoAws.js';
const valido={licitacionId:'2',identificador:' C-1 ',proveedor:' Proveedor ',monto:'1200',inicio:'2028-02-29',termino:'2028-12-01'};
test('valida monto, fechas y asociación sin aceptar propietario del cliente',()=>{
  assert.deepEqual(validarContratoPrueba({...valido,owner_id:'otra'}),{licitacion_id:2,identificador:'C-1',proveedor:'Proveedor',monto_clp:1200,fecha_inicio:'2028-02-29',fecha_termino:'2028-12-01'});
});
test('rechaza montos y fechas incorrectos',()=>{
  for(const datos of [{monto:''},{monto:'1.2'},{monto:'9007199254740992'},{inicio:'2027-02-29'},{termino:'2028-01-01'},{licitacionId:0}])assert.throws(()=>validarContratoPrueba({...valido,...datos}));
});
test('consulta solo la licitación seleccionada',async()=>{
  let filtro;const cliente={from(tabla){assert.equal(tabla,'contratos_prueba');return {select(){return {eq(campo,valor){filtro=[campo,valor];return {order:async()=>({data:[{id:3}],error:null})}}}}}}};
  assert.deepEqual(await cargarContratosPrueba(cliente,2),[{id:3}]);assert.deepEqual(filtro,['licitacion_id',2]);
});
test('no confirma guardados con error',async()=>{
  await assert.rejects(guardarContratoPrueba({from(){return {insert:async()=>({error:{}})}}},valido),/No fue posible confirmar/);
});
