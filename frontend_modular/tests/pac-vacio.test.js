import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

test('PAC vacío ofrece filtros y planificación sin mostrar montos como datos reales', () => {
  const window = {};
  const context = { window, document: { addEventListener() {} }, processes: [], records: [], filtered: () => [], esc: String, Intl, Date, Number, Array, Map, Set };
  vm.runInNewContext(readFileSync(new URL('../../vista_referencia/pac-finanzas.js', import.meta.url), 'utf8'), context);
  const vista = window.mopPacVista();
  assert.match(vista, /No hay planes para el año/);
  assert.match(vista, /crea un proceso en Cartera/);
  assert.match(vista, /id="pac-ano"/);
  assert.match(vista, /data-pac="editar"/);
  assert.doesNotMatch(vista, /Programación y ejecución mensual/);
});

test('PAC con un plan conserva el detalle mensual', () => {
  const year = new Date().getFullYear();
  const process = { id: 'QA-1', name: 'Proceso ficticio', pacPlanes: { [year]: { subtitulo: '22', inicial: [100], vigente: [100] } } };
  const window = { mopPacIndicadores: { calcular: () => ({ variacion: 0, porcentajePagado: 0, porcentajeFacturado: 0, pendiente: 0, saldo: 100 }), presupuesto: () => null } };
  const context = { window, document: { addEventListener() {} }, processes: [process], records: [], filtered: () => [process], esc: String, Intl, Date, Number, Array, Map, Set };
  vm.runInNewContext(readFileSync(new URL('../../vista_referencia/pac-finanzas.js', import.meta.url), 'utf8'), context);
  const vista = window.mopPacVista();
  assert.match(vista, /Programación y ejecución mensual/);
  assert.match(vista, /Proceso ficticio/);
  assert.doesNotMatch(vista, /Sin planes, no hay montos que mostrar/);
});
