import {test} from 'node:test';
import assert from 'node:assert/strict';
import {celdaCsv,generarCsv} from './csv.js';

test('escapa comillas y neutraliza fórmulas',()=>{
  assert.equal(celdaCsv('texto "citado"'),'"texto ""citado"""');
  assert.equal(celdaCsv('=2+2'),'"\'=2+2"');
  assert.equal(celdaCsv('  @suma'),'"\'  @suma"');
});
test('separa columnas y conserva salto de línea',()=>{
  assert.equal(generarCsv(['A','B'],[['x','y']]),'\ufeff"A";"B"\r\n"x";"y"');
});
