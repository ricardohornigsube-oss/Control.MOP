import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {createRequire} from 'node:module';
const {conciliar}=createRequire(import.meta.url)('../../../vista_referencia/pac-conciliacion.js');
test('compara global y asignaciones sin mezclar subtítulos o años',()=>{
  const g={subtitulo:'22',inicial:1000,ajustes:[{monto:-100}]};
  const p=[{pacPlanes:{2026:{subtitulo:'22',presupuestoInicial:300,ajustesPresupuesto:20}}},{pacPlanes:{2026:{subtitulo:'29',presupuestoInicial:800}}},{pacPlanes:{2026:{subtitulo:'22'}}},{pacPlanes:{2025:{subtitulo:'22',presupuestoInicial:500}}}];
  assert.deepEqual(conciliar(g,p,2026),{global:900,asignado:320,diferencia:580,procesos:2,incompletos:1});
});
test('rechaza sumas fuera del rango seguro',()=>assert.throws(()=>conciliar({subtitulo:'22',inicial:Number.MAX_SAFE_INTEGER,ajustes:[{monto:1}]},[],2026)));
