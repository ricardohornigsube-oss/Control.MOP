import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {createRequire} from 'node:module';
const {conciliar,pagoHasta,estadoComparacion,guardarHistorial}=createRequire(import.meta.url)('../../../vista_referencia/pac-conciliacion.js');
test('compara global y asignaciones sin mezclar subtítulos o años',()=>{
  const g={subtitulo:'22',inicial:1000,ajustes:[{monto:-100}]};
  const p=[{pacPlanes:{2026:{subtitulo:'22',presupuestoInicial:300,ajustesPresupuesto:20}}},{pacPlanes:{2026:{subtitulo:'29',presupuestoInicial:800}}},{pacPlanes:{2026:{subtitulo:'22'}}},{pacPlanes:{2025:{subtitulo:'22',presupuestoInicial:500}}}];
  assert.deepEqual(conciliar(g,p,2026),{global:900,asignado:320,diferencia:580,procesos:2,incompletos:1});
});
test('estado parcial tiene prioridad y no equivale a conciliación oficial',()=>{
  assert.deepEqual(estadoComparacion({total:100,excluidos:1},100),{diferencia:0,estado:'parcial'});
  assert.equal(estadoComparacion({total:100,excluidos:0},100).estado,'coincide');
  assert.equal(estadoComparacion({total:100,excluidos:0},80).estado,'diferencia');
});
test('archiva versión solo al cambiar la comparación sin mutar originales',()=>{
  const anterior={monto:100,fechaCorte:'2026-01-31',referencia:'QA'},lista=[];
  assert.equal(guardarHistorial(anterior,{...anterior},lista,'fecha').length,0);
  assert.equal(guardarHistorial(anterior,{...anterior,monto:50},lista,'fecha')[0].monto,100);
  assert.equal(lista.length,0);
});
test('rechaza sumas fuera del rango seguro',()=>assert.throws(()=>conciliar({subtitulo:'22',inicial:Number.MAX_SAFE_INTEGER,ajustes:[{monto:1}]},[],2026)));
test('compara pago al corte, excluyendo movimientos posteriores y de otros procesos',()=>{
  const r=[{processId:'A',type:'Pago',date:'2026-01-02',amount:100},{processId:'A',type:'Reverso',date:'2026-02-02',amount:20},{processId:'A',type:'Pago',date:'2026-03-02',amount:40},{processId:'B',type:'Pago',date:'2026-01-01',amount:999},{processId:'A',type:'Pago',date:'',amount:10}];
  assert.deepEqual(pagoHasta(r,'A',2026,'2026-02-28'),{total:80,excluidos:1});
  assert.throws(()=>pagoHasta(r,'A',2026,'2026-02-30'));
});
