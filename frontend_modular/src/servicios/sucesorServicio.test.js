import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('../../../vista_referencia/index.html',import.meta.url),'utf8');
const codigo=html.match(/function validarServicioSucesor\(data,lista\)\{[\s\S]*?\n\}(?=\nconst processFormOriginal)/)?.[0];
assert.ok(codigo);const ctx=vm.createContext({});vm.runInContext(codigo,ctx);
test('solo admite sucesor del mismo servicio',()=>{
 const lista=[{id:'B',serviceKey:'Fibra'}];
 assert.equal(ctx.validarServicioSucesor({id:'A',serviceKey:' fibra ',successor:'B'},lista),'');
 assert.match(ctx.validarServicioSucesor({id:'A',serviceKey:'Software',successor:'B'},lista),/mismo servicio/);
 assert.match(ctx.validarServicioSucesor({id:'A',serviceKey:'',successor:'B'},lista),/complete el servicio/);
});
test('impide cambiar servicio del sucesor y crear ciclos',()=>{
 assert.match(ctx.validarServicioSucesor({id:'B',serviceKey:'Otro'},[{id:'A',serviceKey:'Fibra',successor:'B'}]),/mismo servicio/);
 assert.match(ctx.validarServicioSucesor({id:'A',serviceKey:'Fibra',successor:'B'},[{id:'B',serviceKey:'Fibra',successor:'A'}]),/ciclo/);
});
