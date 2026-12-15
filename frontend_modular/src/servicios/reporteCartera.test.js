import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prepararReporteCartera} from './reporteCartera.js';

test('reporte separa servicios y años y neutraliza fórmulas',()=>{
  const procesos=[{id:'A',service_id:'fibra',service:'Fibra',name:'=formula',rfi_year:2025,tender_year:2026},{id:'B',service_id:'otro',service:'Otro',name:'No incluir',rfi_year:2025,tender_year:2026}];
  const r=prepararReporteCartera(procesos,{service:'fibra',rfi_year:'2025',tender_year:'2026'});
  assert.equal(r.cantidad,1);assert.match(r.contenido,/'=formula/);assert.doesNotMatch(r.contenido,/No incluir/);
});
test('no incluye procesos cuando los años no coinciden',()=>{
  const r=prepararReporteCartera([{rfi_year:2025,tender_year:2026}],{rfi_year:'2026'});
  assert.equal(r.cantidad,0);
});
