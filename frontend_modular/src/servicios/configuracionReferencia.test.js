import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

test('configuración conserva respaldo y no ofrece permisos ficticios',()=>{
  const html=readFileSync(new URL('../../../vista_referencia/index.html',import.meta.url),'utf8');
  const codigo=html.match(/function configuracionVista\(\)\{[\s\S]*?\n\}(?=\nfunction stageGroup)/)?.[0];
  assert.ok(codigo,'Falta configuración');
  const contexto=vm.createContext({esc:String,processes:[{id:'A'}],records:[]});
  vm.runInContext(codigo,contexto);
  const vista=contexto.configuracionVista();
  for(const accion of ['export','import','recover']) assert.match(vista,new RegExp(`data-act="${accion}"`));
  assert.match(vista,/Personas y roles/);
  assert.match(vista,/no aplican permisos/);
  assert.match(vista,/Homologación institucional/);
  assert.match(vista,/Procesos: <strong>1<\/strong>/);
});

test('rechaza relaciones financieras inexistentes o de otro proceso antes de restaurar',()=>{
  const html=readFileSync(new URL('../../../vista_referencia/index.html',import.meta.url),'utf8');
  const codigo=html.match(/function validarRelacionesRespaldo\(registros\)\{[\s\S]*?\n\}(?=\nasync function importBackup)/)?.[0];
  assert.ok(codigo,'Falta validación de relaciones');
  const contexto=vm.createContext({});vm.runInContext(codigo,contexto);
  assert.throws(()=>contexto.validarRelacionesRespaldo([{id:'P',processId:'A',type:'Pago',installmentId:'falta'}]),/Cuota vinculada/);
  assert.throws(()=>contexto.validarRelacionesRespaldo([{id:'C',processId:'B',type:'Cuota planificada'},{id:'P',processId:'A',type:'Pago',installmentId:'C'}]),/otro proceso/);
  assert.doesNotThrow(()=>contexto.validarRelacionesRespaldo([{id:'C',processId:'A',type:'Cuota planificada'},{id:'F',processId:'A',type:'Factura',installmentId:'C'},{id:'P',processId:'A',type:'Pago',installmentId:'C',sourceId:'F'}]));
  assert.throws(()=>contexto.validarRelacionesRespaldo([{id:'D',processId:'B',type:'Versión documental'},{id:'R',processId:'A',type:'Validación interna',documentRecordId:'D'}]),/otro proceso/);
  assert.throws(()=>contexto.validarRelacionesRespaldo([{id:'R',processId:'A',type:'Validación interna',documentRecordId:'inexistente'}]),/inexistente/);
  assert.doesNotThrow(()=>contexto.validarRelacionesRespaldo([{id:'D',processId:'A',type:'Versión documental'},{id:'R',processId:'A',type:'Validación interna',documentRecordId:'D'}]));
});
