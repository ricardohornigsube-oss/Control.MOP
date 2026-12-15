import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

test('los roles declarados son seleccionables y no se presentan como permisos',()=>{
  const html=readFileSync(new URL('../../../vista_referencia/index.html',import.meta.url),'utf8');
  const script=html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
  assert.ok(script);assert.doesNotThrow(()=>new vm.Script(script));
  for(const texto of ['name="reviewRole"','Validador','Experto técnico','Autorizador','Revisor de Abastecimiento','Revisor jurídico','Evaluador','Administrador de contrato']) assert.ok(html.includes(texto),texto);
  assert.match(html,/no otorga acceso ni facultades de aprobación/);
  assert.match(html,/Rol declarado:/);
});
