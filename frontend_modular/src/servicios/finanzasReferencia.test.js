import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resumenFinanciero} from './finanzasReferencia.js';

test('calcula factura y pago neto solo para el proceso seleccionado',()=>{
  const p={id:'fibra',tender_id:'L-1',contract_amount:1000};
  const r=[{processId:'fibra',type:'Factura',amount:800},{processId:'fibra',type:'Nota de crédito',amount:100},{processId:'fibra',type:'Pago',amount:500},{processId:'fibra',type:'Reverso',amount:50},{processId:'otro',type:'Pago',amount:900}];
  assert.deepEqual(resumenFinanciero(p,r),{disponible:true,contrato:1000,planificado:0,facturado:700,pagado:450,saldo:250});
});
test('no inventa cifras ante datos contractuales o movimientos inválidos',()=>{
  assert.equal(resumenFinanciero({id:'a',contract_amount:100},[]).disponible,false);
  assert.equal(resumenFinanciero({id:'a',tender_id:'L'},[]).disponible,false);
  assert.equal(resumenFinanciero({id:'a',tender_id:'L',contract_amount:100},[{processId:'a',type:'Pago',amount:'incorrecto'}]).disponible,false);
});
