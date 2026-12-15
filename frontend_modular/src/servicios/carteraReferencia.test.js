import {test} from 'node:test';
import assert from 'node:assert/strict';
import {leerCarteraReferencia,leerRegistrosReferencia,mapearCartera,NOMBRE_BASE_REFERENCIA} from './carteraReferencia.js';

test('agrupa servicios y conserva los identificadores y años independientes',()=>{
  const datos=[{id:'1',name:'Fibra',serviceKey:'Internet',rfiId:'RFI-1',mp:'LIC-2',year:2025,tenderYear:2026},{id:'2',name:'Licencias',serviceKey:'Software',rfiId:'RFI-3'}];
  const resultado=mapearCartera(datos);
  assert.equal(resultado.services.length,2);
  assert.deepEqual([resultado.processes[0].rfi_id,resultado.processes[0].tender_id,resultado.processes[0].rfi_year,resultado.processes[0].tender_year],['RFI-1','LIC-2',2025,2026]);
  assert.equal(resultado.processes[1].service_id,'Software');
  assert.equal(datos[0].rfiId,'RFI-1');
});

test('consulta la base existente en modo de solo lectura y cierra la conexión',async()=>{
  let cerrada=false;
  const factory={open(nombre){
    assert.equal(nombre,NOMBRE_BASE_REFERENCIA);
    const request={};
    queueMicrotask(()=>{
      request.result={close(){cerrada=true},transaction(nombreAlmacen,modo){
        assert.equal(nombreAlmacen,'processes'); assert.equal(modo,'readonly');
        const tx={objectStore(){return {getAll(){
          const lectura={};
          queueMicrotask(()=>{lectura.result=[{id:'1',name:'Fibra',serviceKey:'Internet'}];lectura.onsuccess();queueMicrotask(()=>tx.oncomplete())});
          return lectura;
        }}}}; return tx;
      }}; request.onsuccess();
    }); return request;
  }};
  const resultado=await leerCarteraReferencia(factory);
  assert.equal(resultado.processes[0].name,'Fibra'); assert.equal(cerrada,true);
});

test('si no existe la base anterior cancela su creación',async()=>{
  let cancelada=false;
  const factory={open(){const solicitud={transaction:{abort(){cancelada=true;queueMicrotask(()=>solicitud.onerror())}}};queueMicrotask(()=>solicitud.onupgradeneeded());return solicitud}};
  assert.deepEqual(await leerCarteraReferencia(factory),{services:[],processes:[]});
  assert.equal(cancelada,true);
});

test('informa el error de apertura sin modificar información',async()=>{
  const factory={open(){const solicitud={};queueMicrotask(()=>solicitud.onerror());return solicitud}};
  await assert.rejects(leerCarteraReferencia(factory),/No se pudo abrir/);
});

test('bitácora utiliza el índice del proceso seleccionado y solo lectura',async()=>{
  let cerrada=false;
  const factory={open(){const request={};queueMicrotask(()=>{request.result={close(){cerrada=true},transaction(almacen,modo){
    assert.equal(almacen,'records');assert.equal(modo,'readonly');
    const tx={objectStore(){return {index(nombre){assert.equal(nombre,'processId');return {getAll(id){assert.equal(id,'PROCESO-A');const lectura={};queueMicrotask(()=>{lectura.result=[{id:'r1',processId:id,type:'Pago'}];lectura.onsuccess();queueMicrotask(()=>tx.oncomplete())});return lectura}}}}}};return tx;
  }};request.onsuccess()});return request}};
  const registros=await leerRegistrosReferencia('PROCESO-A',factory);
  assert.deepEqual(registros,[{id:'r1',processId:'PROCESO-A',type:'Pago'}]);assert.equal(cerrada,true);
});
