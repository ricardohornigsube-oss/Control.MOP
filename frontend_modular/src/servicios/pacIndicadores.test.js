import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {calcular,presupuesto}=require('../../../vista_referencia/pac-indicadores.js');
test('distingue programación, factura y pago y calcula diferencias',()=>{
  assert.deepEqual(calcular({inicial:1000,vigente:1200,facturado:900,pagado:600}),{variacion:200,saldo:600,pendiente:300,porcentajePagado:50,porcentajeFacturado:75});
});
test('sin programación no presenta porcentajes como cero',()=>{
  const resultado=calcular({inicial:0,vigente:0,facturado:0,pagado:0});
  assert.equal(resultado.porcentajePagado,null); assert.equal(resultado.porcentajeFacturado,null);
});
test('rechaza importes no seguros',()=>assert.throws(()=>calcular({inicial:0,vigente:Infinity,facturado:0,pagado:0})));
test('presupuesto inicial y ajustes se distinguen de programación y pagos',()=>{
  assert.deepEqual(presupuesto({presupuestoInicial:1000,ajustesPresupuesto:-200},700,400),{inicial:1000,ajustes:-200,vigente:800,saldoProgramacion:100,saldoPago:400,porcentajePagado:50});
});
test('un presupuesto no informado no se convierte en cero',()=>assert.equal(presupuesto({},0,0),null));
test('presupuesto cero no inventa porcentaje y ajuste negativo no lo vuelve menor que cero',()=>{
  assert.equal(presupuesto({presupuestoInicial:0},0,0).porcentajePagado,null);
  assert.throws(()=>presupuesto({presupuestoInicial:100,ajustesPresupuesto:-101},0,0));
});
