import {test} from 'node:test';
import assert from 'node:assert/strict';
import {indicadoresReferencia} from './indicadoresReferencia.js';

test('los indicadores respetan servicio y años RFI y licitación por separado',()=>{
  const procesos=[{id:'1',service_id:'fibra',stage:'Validación interna RFI',rfi_year:2025,tender_year:2026},{id:'2',service_id:'fibra',stage:'Formalización / contrato',rfi_year:2026,tender_year:2026},{id:'3',service_id:'software',stage:'Implementación',rfi_year:2025,tender_year:2026}];
  const resultado=indicadoresReferencia(procesos,{service:'fibra',rfi_year:'2025',tender_year:'2026'});
  assert.equal(resultado.total,1);assert.equal(resultado.etapas.RFI,1);assert.equal(resultado.etapas.Contrato,0);
  assert.equal(Object.values(resultado.etapas).reduce((a,b)=>a+b,0),resultado.total);
});

test('las etapas desconocidas no desaparecen',()=>{
  const resultado=indicadoresReferencia([{stage:'Desconocido'}],{});
  assert.equal(resultado.etapas['Sin clasificar'],1);
});
