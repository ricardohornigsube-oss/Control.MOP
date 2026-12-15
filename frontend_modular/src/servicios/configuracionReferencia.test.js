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
