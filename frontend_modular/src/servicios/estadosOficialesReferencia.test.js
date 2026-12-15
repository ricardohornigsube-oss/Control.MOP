import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

test('estados oficiales son campos separados y se identifican como declaración manual',()=>{
  const html=readFileSync(new URL('../../../vista_referencia/index.html',import.meta.url),'utf8');
  const codigo=html.match(/^function processForm\(p=\{\}\).*$/m)?.[0];
  assert.ok(codigo);let vista='';
  const contexto=vm.createContext({showDialog:x=>{vista=x},esc:String,options:(items,v)=>items.join('|')+':'+(v||''),processes:[],CATALOGS:{stages:[],statuses:[],priorities:[]},$:()=>({})});
  vm.runInContext(codigo,contexto);
  contexto.processForm({id:'QA',name:'Proceso ficticio',rfiOfficialStatus:'Publicado',tenderOfficialStatus:'Desierta'});
  for(const campo of ['rfiOfficialStatus','rfiOfficialRef','tenderOfficialStatus','tenderOfficialRef'])assert.match(vista,new RegExp(`name="${campo}"`));
  assert.match(vista,/no verifica ni publica en Mercado Público/);
  assert.match(html,/no se consulta ni actualiza Mercado Público/);
});
