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
  if(typeof module!=='undefined'&&module.exports)module.exports={conciliar};else root.mopPacConciliacion={conciliar};
})(typeof window!=='undefined'?window:globalThis);
