import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validarNota,agregarNotaLocal} from './bitacoraLocal.js';

test('acepta solo notas no financieras y conserva la asociación al proceso',()=>{
  const nota=validarNota('A',{type:'Hito de implementación',detail:'  Instalación  ',date:'2026-12-15'});
  assert.equal(nota.processId,'A');assert.equal(nota.detail,'Instalación');
  assert.throws(()=>validarNota('A',{type:'Pago',detail:'x'}));
  assert.throws(()=>validarNota('A',{type:'Hito de implementación',detail:' '}));
});

test('agrega la nota solo cuando el proceso existe en la misma transacción',async()=>{
  let registro,cerrada=false;
  const factory={open(){const solicitud={};queueMicrotask(()=>{solicitud.result={close(){cerrada=true},transaction(stores,mode){
    assert.deepEqual(stores,['processes','records']);assert.equal(mode,'readwrite');
    const tx={objectStore(nombre){if(nombre==='processes')return {get(id){assert.equal(id,'A');const q={};queueMicrotask(()=>{q.result={id:'A'};q.onsuccess()});return q}};return {add(nota){registro=nota;queueMicrotask(()=>tx.oncomplete())}}}};return tx;
  }};solicitud.onsuccess()});return solicitud}};
  await agregarNotaLocal('A',{type:'Acuerdo de proyecto',detail:'Acta'},factory,()=> 'id-ficticio');
  assert.equal(registro.processId,'A');assert.equal(registro.id,'id-ficticio');assert.equal(cerrada,true);
});

test('rechaza la nota cuando falta el proceso',async()=>{
  let inserciones=0;
  const factory={open(){const solicitud={};queueMicrotask(()=>{solicitud.result={close(){},transaction(){const tx={abort(){queueMicrotask(()=>tx.onabort())},objectStore(nombre){if(nombre==='records')return {add(){inserciones++}};return {get(){const q={};queueMicrotask(()=>{q.result=undefined;q.onsuccess()});return q}}}};return tx}};solicitud.onsuccess()});return solicitud}};
  await assert.rejects(agregarNotaLocal('A',{type:'Acuerdo de proyecto',detail:'Acta'},factory,()=> 'id'),/ya no existe/);assert.equal(inserciones,0);
});

test('valida fechas reales y años bisiestos',()=>{
  const nota={type:'Hito de implementación',detail:'Prueba'};
  assert.equal(validarNota('A',{...nota,date:'2028-02-29'}).date,'2028-02-29');
  for(const date of ['2026-02-29','2026-02-30','2026-13-01','2026-00-10','2026-1-01'])
    assert.throws(()=>validarNota('A',{...nota,date}),/fecha no es válida/i);
});
