import {test} from 'node:test';
import assert from 'node:assert/strict';
import {carteraFinanciera,filtrarFinanzas} from './carteraFinanciera.js';

test('mantiene procesos separados y filtra servicio',async()=>{
  const p=[{id:'a',service_id:'fibra',tender_id:'L1',contract_amount:100},{id:'b',service_id:'software',tender_id:'L2',contract_amount:200}];
  const filas=await carteraFinanciera(p,async id=>[{processId:id,type:'Pago',amount:id==='a'?10:20}],1);
  assert.equal(filas[0].resumen.pagado,10);assert.equal(filas[1].resumen.pagado,20);
  assert.deepEqual(filtrarFinanzas(filas,'fibra').map(x=>x.proceso.id),['a']);
});
test('propaga error de lectura y no presenta datos incompletos',async()=>{
  await assert.rejects(carteraFinanciera([{id:'a'}],async()=>{throw Error('error de lectura')}),/error de lectura/);
});
