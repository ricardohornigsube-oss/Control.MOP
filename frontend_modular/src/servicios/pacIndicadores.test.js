import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {calcular}=require('../../../vista_referencia/pac-indicadores.js');
test('distingue programación, factura y pago y calcula diferencias',()=>{
  assert.deepEqual(calcular({inicial:1000,vigente:1200,facturado:900,pagado:600}),{variacion:200,saldo:600,pendiente:300,porcentajePagado:50,porcentajeFacturado:75});
});
test('sin programación no presenta porcentajes como cero',()=>{
  const resultado=calcular({inicial:0,vigente:0,facturado:0,pagado:0});
  assert.equal(resultado.porcentajePagado,null); assert.equal(resultado.porcentajeFacturado,null);
});
test('rechaza importes no seguros',()=>assert.throws(()=>calcular({inicial:0,vigente:Infinity,facturado:0,pagado:0})));
