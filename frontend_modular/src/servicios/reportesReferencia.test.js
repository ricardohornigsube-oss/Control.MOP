import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const html=readFileSync(new URL('../../../vista_referencia/index.html',import.meta.url),'utf8');
const line=name=>{const result=html.match(new RegExp('^function '+name+'\\(.*$','m'));assert.ok(result,`Falta ${name}`);return result[0]};

test('los reportes seleccionan procesos por etapa sin mezclar el filtro',()=>{
  const context=vm.createContext({records:[{processId:'B',type:'Hito de implementación'}],calculateFinancialSummary:id=>({net:id==='A'?100:0,paid:0,balance:id==='A'?100:0})});
  vm.runInContext(line('stageGroup')+'\n'+line('filasReporte'),context);
  const items=[{id:'A',name:'Internet',stage:'Redacción RFI',rfiId:'R1'},{id:'B',name:'Licencias',stage:'Implementación'}];
  assert.equal(context.filasReporte(items,'rfi').length,1);
  assert.equal(context.filasReporte(items,'rfi')[0][1],'A');
  assert.equal(context.filasReporte(items,'implementacion')[0][1],'B');
  assert.equal(context.filasReporte(items,'cartera')[0][10],100);
});

test('el script completo de la página conserva sintaxis válida',()=>{
  const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length,1);
  assert.doesNotThrow(()=>new vm.Script(scripts[0][1]));
});

test('cada fila de reporte permite abrir su expediente',()=>{
  const context=vm.createContext({filasReporte:()=>[['Servicio','PROCESO-1','Prueba','RFI','Ana','','','',0,0,0]],reporteActivo:'cartera',REPORTES:{cartera:'Cartera'},filterPanel:()=>'',esc:String,money:String});
  vm.runInContext(line('reporteVista'),context);
  const markup=context.reporteVista([]);
  assert.match(markup,/data-act="open" data-id="PROCESO-1"/);
});
