import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

test('la anticipación cero se respeta y no se reemplaza por 180 días',()=>{
  const html=readFileSync(new URL('../../../vista_referencia/index.html',import.meta.url),'utf8');
  const codigo=html.match(/function calculateContinuityRisk\(p\)\{.*?\}(?=function costsByYear)/)?.[0];
  assert.ok(codigo,'Falta la regla de continuidad');
  const contexto=vm.createContext({calculateContractDaysRemaining:()=>20});
  vm.runInContext(codigo,contexto);
  assert.match(contexto.calculateContinuityRisk({recurrent:'Sí',endDate:'2027-01-01',leadDays:'0'}),/fuera de la ventana/);
  assert.match(contexto.calculateContinuityRisk({recurrent:'Sí',endDate:'2027-01-01',leadDays:'30'}),/30 días/);
  assert.match(contexto.calculateContinuityRisk({recurrent:'Sí',endDate:'2027-01-01',leadDays:''}),/180 días/);
});
