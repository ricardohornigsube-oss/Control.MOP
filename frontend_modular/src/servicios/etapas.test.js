import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {grupoEtapa} from './etapas.js';

test('clasifica las etapas del ciclo de vida', () => {
  for (const [etapa, esperado] of [['Idea / necesidad','Iniciativa'],['Validación interna RFI','RFI'],['Redacción de bases','Licitación'],['Evaluación por comisión','Licitación'],['Formalización / contrato','Contrato'],['Implementación','Implementación'],['Continuidad','Operación y continuidad'],['Cierre','Cierre']]) {
    assert.equal(grupoEtapa(etapa), esperado);
  }
  assert.equal(grupoEtapa('etapa desconocida'), 'Sin clasificar');
});
