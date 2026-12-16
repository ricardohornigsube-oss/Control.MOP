import {test} from 'node:test';
import {deepStrictEqual} from 'node:assert';
import {procesosDelServicio} from './servicioProcesos.js';

test('agrupa solo procesos del mismo servicio sin modificar el origen',()=>{
  const datos=[{id:'P-2',service_id:1,predecessor_id:'P-1'},{id:'P-3',service_id:2},{id:'P-1',service_id:1}];
  deepStrictEqual(procesosDelServicio(datos,datos[0]).map(p=>p.id),['P-1','P-2']);
  deepStrictEqual(datos.map(p=>p.id),['P-2','P-3','P-1']);
});
test('no mezcla procesos sin servicio',()=>deepStrictEqual(procesosDelServicio([{id:'A'},{id:'B'}],{id:'A'}),[]));
