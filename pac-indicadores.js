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
  if(typeof module!=='undefined'&&module.exports)module.exports={calcular};
  else root.mopPacIndicadores={calcular};
})(typeof window!=='undefined'?window:globalThis);
