import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {filtrarCartera, filtrosIniciales, opcionesCartera} from './filtrosCartera.js';

const procesos=[{id:'P1',name:'Fibra',service:'Internet',service_id:1,stage:'Redacción RFI',responsible:'Ana',rfi_id:'R-1',tender_id:'L-1',rfi_year:2025,tender_year:2026},{id:'P2',name:'Licencias',service:'Software',service_id:2,stage:'Cierre',responsible:'Luis',rfi_year:2026,tender_year:2025}];
test('filtra años RFI y licitación de forma independiente',()=>{
  assert.deepEqual(filtrarCartera(procesos,{...filtrosIniciales,anoRfi:'2025'}).map(p=>p.id),['P1']);
  assert.deepEqual(filtrarCartera(procesos,{...filtrosIniciales,anoLicitacion:'2025'}).map(p=>p.id),['P2']);
});
test('combina servicio, etapa y búsqueda sin mezclar procesos',()=>{
  assert.deepEqual(filtrarCartera(procesos,{...filtrosIniciales,servicio:'1',etapa:'Redacción RFI',busqueda:'r-1'}).map(p=>p.id),['P1']);
  assert.equal(filtrarCartera(procesos,{...filtrosIniciales,servicio:'2',busqueda:'Fibra'}).length,0);
  assert.deepEqual(opcionesCartera(procesos,'responsible'),['Ana','Luis']);
});
