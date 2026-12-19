import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resumenRevisiones} from './resumenRevisiones.js';

test('solo usa la última versión de la etapa indicada',()=>{
  const datos=[
    {version:1,category:'rfi',observations:[{id:1,area:'Tecnica',decision:'conforme'}]},
    {version:2,category:'rfi',observations:[]},
    {version:5,category:'licitacion',observations:[]},
  ];
  assert.deepEqual(resumenRevisiones(datos,'rfi'),{
    version:2,controles:[{codigo:'Tecnica',nombre:'Contraparte técnica',decision:'pendiente'}],
  });
});
test('una observación posterior reemplaza la conformidad anterior',()=>{
  const datos=[{version:1,category:'licitacion',observations:[
    {id:2,area:'Tecnica',decision:'conforme'},
    {id:3,area:'tecnica',decision:'observacion'},
    {id:4,area:'Juridica',decision:'conforme'},
  ]}];
  const estado=resumenRevisiones(datos,'licitacion');
  assert.deepEqual(estado.controles.map(x=>x.decision),['observacion','pendiente','conforme']);
});
test('sin versión muestra pendientes y rechaza etapa desconocida',()=>{
  assert.equal(resumenRevisiones([],'rfi').version,null);
  assert.equal(resumenRevisiones([],'licitacion').controles.length,3);
  assert.equal(resumenRevisiones([],'desconocida'),null);
});
