import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

test('el formulario conserva modalidad y foro independientes y anticipación cero',()=>{
  const html=readFileSync(new URL('../../../vista_referencia/index.html',import.meta.url),'utf8');
  const codigo=html.match(/^function processForm\(p=\{\}\).*$/m)?.[0];
  assert.ok(codigo);
  let vista='';
  const contexto=vm.createContext({showDialog:x=>{vista=x},esc:String,options:(items,vacio)=>items.join('|')+':'+(vacio||''),processes:[],CATALOGS:{stages:[],statuses:[],priorities:[]},$:()=>({})});
  vm.runInContext(codigo,contexto);
  contexto.processForm({id:'QA',name:'Proceso ficticio',leadDays:0,rfiVisibility:'Privadas',rfiForum:'Habilitado'});
  assert.match(vista,/name="rfiVisibility"/);
  assert.match(vista,/name="rfiForum"/);
  assert.match(vista,/name="leadDays"[^>]*value="0"/);
});
