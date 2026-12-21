const assert = require('node:assert/strict');
const {leerUtm, orientar} = require('../../vista_referencia/orientacion-compra.js');
assert.equal(leerUtm('1000,0001').valor, 10000001);
assert.equal(leerUtm('1000.0000').valor, 10000000);
for (const valor of ['0', '-1', '1.000,00', '1000.00001', 'abc']) {
  assert.ok(leerUtm(valor).error, valor);
}
function mensajes(ruta, monto, complejidad='') {
  return orientar({purchaseRoute:ruta,amountUtm:monto,tenderComplexity:complejidad}).mensajes.join(' ');
}
assert.match(mensajes('licitacion_publica','99,9999'), /L1/);
assert.match(mensajes('licitacion_publica','100'), /LE/);
assert.match(mensajes('licitacion_publica','1000'), /LP/);
assert.match(mensajes('licitacion_publica','5000'), /LR/);
assert.match(mensajes('licitacion_publica','5000'), /Monto exacto de 5.000/);
assert.doesNotMatch(mensajes('licitacion_publica','5000'), /Sobre 5.000 UTM/);
assert.match(mensajes('licitacion_publica','5000,0001'), /Sobre 5.000 UTM/);
assert.match(mensajes('licitacion_publica','100','alta'), /complejidad declarada/);
assert.match(mensajes('convenio_marco','1000'), /Monto exacto de 1.000/);
assert.match(mensajes('convenio_marco','1000,0001'), /Gran Compra/);
assert.doesNotMatch(mensajes('compra_agil','100'), /supera 100/);
assert.match(mensajes('compra_agil','100,0001'), /supera 100/);
assert.match(mensajes('trato_directo','1500'), /causal/);
assert.match(mensajes('compra_cotizacion','1500'), /causal/);
const caso = orientar({purchaseRoute:'licitacion_publica',amountUtm:'5001',rfiDecision:'no-prevista',serviceNature:'recurrente'}).mensajes.join(' ');
assert.match(caso, /no se prevé consulta/);
assert.match(caso, /proceso sucesor/);
console.log('Orientación por modalidad y límites comprobada sin decisiones automáticas.');
