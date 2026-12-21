const assert = require('node:assert/strict');
global.window = {};
global.document = {addEventListener() {}};
const {calcular, fechaValida} = require('../../vista_referencia/pac-finanzas.js');
assert.equal(fechaValida('2024-02-29'), true);
for (const fecha of ['2026-02-29', '2026-04-31', '2026-01-00', '2026-13-01', '2026-1-01', '']) {
  assert.equal(fechaValida(fecha), false, fecha);
}
const plan = {id:'A', pacPlanes:{2026:{inicial:Array(12).fill(0), vigente:Array(12).fill(0)}}};
const resultado = calcular(plan, [
  {processId:'A', type:'Factura', date:'2026-02-28', amount:1000},
  {processId:'A', type:'Pago', date:'2026-03-01', amount:400},
  {processId:'A', type:'Pago', date:'2026-02-31', amount:900},
  {processId:'B', type:'Pago', date:'2026-02-28', amount:8000},
], 2026);
assert.equal(resultado.facturado[1], 1000);
assert.equal(resultado.pagado[2], 400);
assert.equal(resultado.pagado[1], 0);
assert.equal(resultado.excluidos, 1);
console.log('Fechas reales y separación de movimientos PAC verificadas.');
