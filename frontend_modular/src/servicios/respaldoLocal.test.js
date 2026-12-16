import {test} from 'node:test';
import assert from 'node:assert/strict';
import {crearRespaldo,leerRespaldoLocal} from './respaldoLocal.js';
test('formato compatible conserva procesos y relaciones',()=>{
  const copia=crearRespaldo([{id:'A'}],[{id:'r1',processId:'A'}],new Date('2026-01-01T00:00:00Z'));
  assert.equal(copia.schema,'mop-rc5-prototype');assert.equal(copia.version,1);assert.equal(copia.records[0].processId,copia.processes[0].id);
});
test('lee ambos almacenes en una transacción de solo lectura',async()=>{
  let cerrada=false;const factory={open(){let req={};queueMicrotask(()=>{req.result={close(){cerrada=true},transaction(stores,modo){assert.deepEqual(stores,['processes','records']);assert.equal(modo,'readonly');const tx={objectStore(n){return {getAll(){const q={result:n==='processes'?[{id:'A'}]:[{id:'r',processId:'A'}]};if(n==='records')queueMicrotask(()=>tx.oncomplete());return q}}}};return tx}};req.onsuccess()});return req}};
  const copia=await leerRespaldoLocal(factory);assert.equal(copia.processes.length,1);assert.equal(copia.records.length,1);assert.equal(cerrada,true);
});
