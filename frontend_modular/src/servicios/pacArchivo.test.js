import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {createRequire} from 'node:module';
const {parsear}=createRequire(import.meta.url)('../../../vista_referencia/pac-archivo.js');
const h='proceso_id;fecha_corte;monto_pagado_clp;referencia\n';
test('interpreta encabezados y referencias CSV entre comillas',()=>assert.deepEqual(parsear(h+'P1;2026-02-28;100;"Memo; QA"'),[{proceso:'P1',fecha:'2026-02-28',monto:100,referencia:'Memo; QA'}]));
test('rechaza duplicados, fechas imposibles y montos no enteros',()=>{
  assert.throws(()=>parsear(h+'P1;2026-01-01;1;A\np1;2026-01-01;2;B'));
  assert.throws(()=>parsear(h+'P1;2026-02-30;1;A'));
  assert.throws(()=>parsear(h+'P1;2026-01-01;1,2;A'));
});
test('rechaza comillas sin cierre y formatos no admitidos',()=>{
  assert.throws(()=>parsear(h+'P1;2026-01-01;1;"A'));
  assert.throws(()=>parsear('otra;cabecera'));
});
