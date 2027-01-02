/* Comparación interna, no equivale a conciliación contable oficial. */
(function(root){
  'use strict';
  function conciliar(global,procesos,ano){
    const key=s=>String(s||'').trim().toLocaleLowerCase('es');
    const planes=procesos.map(p=>p.pacPlanes?.[ano]).filter(p=>p&&key(p.subtitulo)===key(global.subtitulo));
    const asignados=[];let incompletos=0;
    for(const p of planes){
      if(p.presupuestoInicial==null||p.presupuestoInicial===''){incompletos++;continue}
      const base=Number(p.presupuestoInicial),ajuste=Number(p.ajustesPresupuesto??0),total=base+ajuste;
      if(!Number.isSafeInteger(base)||base<0||!Number.isSafeInteger(ajuste)||!Number.isSafeInteger(total)||total<0){incompletos++;continue}
      asignados.push(total);
    }
    let globalTotal=global.inicial;for(const a of global.ajustes)globalTotal+=a.monto;
    const total=asignados.reduce((a,b)=>a+b,0);
    if(!Number.isSafeInteger(globalTotal)||!Number.isSafeInteger(total)||!Number.isSafeInteger(globalTotal-total))throw Error('Montos fuera de rango');
    return {global:globalTotal,asignado:total,diferencia:globalTotal-total,procesos:planes.length,incompletos};
  }
  function pagoHasta(registros,proceso,ano,corte){
    const fechaValida=s=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(s||''))return false;const d=new Date(s+'T00:00:00Z');return !Number.isNaN(d.valueOf())&&d.toISOString().slice(0,10)===s};
    if(!fechaValida(corte)||Number(corte.slice(0,4))!==Number(ano))throw Error('Fecha de corte inválida para el año PAC');
    let total=0,excluidos=0;
    for(const r of registros.filter(x=>x.processId===proceso&&['Pago','Reverso'].includes(x.type))){
      if(!fechaValida(r.date)||r.amount==null||String(r.amount).trim()===''||!Number.isSafeInteger(Number(r.amount))||Number(r.amount)<0){excluidos++;continue}
      if(Number(r.date.slice(0,4))!==Number(ano)||r.date>corte)continue;
      total+=(r.type==='Reverso'?-1:1)*Number(r.amount);
      if(!Number.isSafeInteger(total))throw Error('Monto fuera de rango seguro');
    }
    return {total,excluidos};
  }
  function estadoComparacion(resultado,monto){
    if(!resultado||!Number.isSafeInteger(resultado.total)||!Number.isSafeInteger(resultado.excluidos)||resultado.excluidos<0||!Number.isSafeInteger(monto)||monto<0)throw Error('Comparación inválida');
    const diferencia=resultado.total-monto;if(!Number.isSafeInteger(diferencia))throw Error('Monto fuera de rango');
    return {diferencia,estado:resultado.excluidos?'parcial':diferencia===0?'coincide':'diferencia'};
  }
  function guardarHistorial(anterior,nueva,historial,ahora){
    const lista=Array.isArray(historial)?historial.slice():[];
    const campos=['monto','fechaCorte','fecha','referencia','responsable'];
    if(anterior&&campos.some(c=>anterior[c]!==nueva?.[c]))lista.push({...anterior,archivadaEn:ahora});
    return lista;
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={conciliar,pagoHasta,estadoComparacion,guardarHistorial};else root.mopPacConciliacion={conciliar,pagoHasta,estadoComparacion,guardarHistorial};
})(typeof window!=='undefined'?window:globalThis);
