/* Indicadores de planificación interna: no constituyen ejecución presupuestaria oficial. */
(function(root){
  'use strict';
  function calcular(t){
    const valores=['inicial','vigente','facturado','pagado'];
    if(!t||!valores.every(k=>Number.isSafeInteger(t[k])))throw new TypeError('Montos PAC inválidos');
    const variacion=t.vigente-t.inicial,saldo=t.vigente-t.pagado,pendiente=t.facturado-t.pagado;
    if(![variacion,saldo,pendiente].every(Number.isSafeInteger))throw new RangeError('Monto fuera de rango seguro');
    return {variacion,saldo,pendiente,porcentajePagado:t.vigente>0?t.pagado/t.vigente*100:null,porcentajeFacturado:t.vigente>0?t.facturado/t.vigente*100:null};
  }
  function presupuesto(plan,programado,pagado){
    if(plan?.presupuestoInicial===null||plan?.presupuestoInicial===undefined||plan.presupuestoInicial==='')return null;
    const inicial=Number(plan.presupuestoInicial),ajustes=Number(plan.ajustesPresupuesto??0);
    if(!Number.isSafeInteger(inicial)||inicial<0||!Number.isSafeInteger(ajustes)||!Number.isSafeInteger(programado)||!Number.isSafeInteger(pagado))throw new TypeError('Presupuesto inválido');
    const vigente=inicial+ajustes;
    if(!Number.isSafeInteger(vigente)||vigente<0||!Number.isSafeInteger(vigente-programado)||!Number.isSafeInteger(vigente-pagado))throw new RangeError('Presupuesto fuera de rango');
    return {inicial,ajustes,vigente,saldoProgramacion:vigente-programado,saldoPago:vigente-pagado,porcentajePagado:vigente>0?pagado/vigente*100:null};
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={calcular,presupuesto};
  else root.mopPacIndicadores={calcular,presupuesto};
})(typeof window!=='undefined'?window:globalThis);
