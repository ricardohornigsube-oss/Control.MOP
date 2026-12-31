import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('la aclaración del monto contractual está en ambas vistas y solo se muestra para contratos', async () => {
  const original = await readFile(new URL('../../../vista_referencia/formulario-contextual.js', import.meta.url), 'utf8');
  const copiaAws = await readFile(new URL('../../public/referencia/formulario-contextual.js', import.meta.url), 'utf8');
  assert.equal(copiaAws, original);
  assert.match(original, /Este monto queda en la bitácora del contrato/);
  assert.match(original, /visible\(notaContrato, t === 'Contrato'\)/);
});
