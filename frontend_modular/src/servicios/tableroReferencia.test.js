import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

test('el tablero publicado clasifica cada etapa sin ocultar estados desconocidos', () => {
  const html=readFileSync(new URL('../../../vista_referencia/index.html',import.meta.url),'utf8');
  const codigo=html.match(/^function stageGroup\(stage\).*$/m)?.[0];
  assert.ok(codigo,'La función debe existir en la página principal');
  const clasificar=vm.runInNewContext(`(${codigo})`);
  const casos=[['Idea / necesidad','Idea'],['Validación interna RFI','RFI'],['Evaluación por comisión','Licitación'],['Formalización / contrato','Contrato'],['Implementación','Implementación'],['Continuidad','Operación y continuidad'],['Estado no previsto','Sin clasificar'],['','Sin clasificar'],['   ','Sin clasificar']];
  for(const [etapa,grupo] of casos) assert.equal(clasificar(etapa),grupo);
});
