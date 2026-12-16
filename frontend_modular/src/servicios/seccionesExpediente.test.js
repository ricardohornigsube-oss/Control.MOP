import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registrosSeccion} from './seccionesExpediente.js';
test('agrupa RFI, licitación y finanzas sin perder tipos desconocidos',()=>{
  const filas=[{id:'1',type:'Pregunta RFI'},{id:'2',type:'Oferta'},{id:'3',type:'Pago'},{id:'4',type:'Otro futuro'}];
  assert.deepEqual(registrosSeccion(filas,'RFI').map(r=>r.id),['1']);
  assert.deepEqual(registrosSeccion(filas,'Licitación').map(r=>r.id),['2']);
  assert.deepEqual(registrosSeccion(filas,'Finanzas').map(r=>r.id),['3']);
  assert.equal(registrosSeccion(filas,'Todos los registros').length,4);
});
test('una observación RFI también es visible en validaciones',()=>{
  const filas=[{type:'Observación RFI'}];assert.equal(registrosSeccion(filas,'Validaciones').length,1);
});
