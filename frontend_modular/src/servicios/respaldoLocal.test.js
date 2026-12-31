import {test} from 'node:test';
import assert from 'node:assert/strict';
import {crearRespaldo,leerRespaldoLocal} from './respaldoLocal.js';
test('formato compatible conserva procesos y relaciones',()=>{
  const copia=crearRespaldo([{id:'A'}],[{id:'r1',processId:'A'}],new Date('2026-01-01T00:00:00Z'),[{subtitulo:'22',monto:100}]);
  assert.equal(copia.schema,'mop-rc5-prototype');assert.equal(copia.version,1);assert.equal(copia.records[0].processId,copia.processes[0].id);assert.deepEqual(copia.pacGlobal,[{subtitulo:'22',monto:100}]);
});
function fabrica(pac){
  let cerrada=false;const factory={open(){let req={};queueMicrotask(()=>{req.result={close(){cerrada=true},transaction(stores,modo){assert.deepEqual(stores,['processes','records','settings']);assert.equal(modo,'readonly');const tx={objectStore(n){return {getAll(){return {result:n==='processes'?[{id:'A'}]:[{id:'r',processId:'A'}]}},get(key){assert.equal(n,'settings');assert.equal(key,'pacGlobalV1');queueMicrotask(()=>tx.oncomplete());return {result:pac}}}}};return tx}};req.onsuccess()});return req}};return {factory,cerrada:()=>cerrada};
}
test('lee procesos, registros y presupuesto en una transacción de solo lectura',async()=>{
  const f=fabrica({items:[{subtitulo:'22',monto:100}]});const copia=await leerRespaldoLocal(f.factory);assert.equal(copia.processes.length,1);assert.equal(copia.records.length,1);assert.equal(copia.pacGlobal[0].monto,100);assert.equal(f.cerrada(),true);
});
test('conserva presupuesto vacío cuando no se ha registrado',async()=>{
  const f=fabrica(undefined);assert.deepEqual((await leerRespaldoLocal(f.factory)).pacGlobal,[]);
});
test('el respaldo conserva adjuntos y debe tratarse como información sensible',()=>{
  const procesos=[{id:'A',initiativeAttachment:'archivo-iniciativa'}];
  const registros=[{id:'R',processId:'A',fileContent:'archivo-version',recordAttachment:'archivo-registro'}];
  const copia=crearRespaldo(procesos,registros);
  assert.equal(copia.processes[0].initiativeAttachment,'archivo-iniciativa');
  assert.equal(copia.records[0].fileContent,'archivo-version');
  assert.equal(copia.records[0].recordAttachment,'archivo-registro');
});
test('rechaza presupuesto malformado sin generar un respaldo incompleto',async()=>{
  const f=fabrica({items:'inválido'});await assert.rejects(leerRespaldoLocal(f.factory),/validar/);assert.equal(f.cerrada(),true);
});
