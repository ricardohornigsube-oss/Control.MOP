// Resumen interno por proceso, no constituye conciliación ni pago oficial.
export function resumenFinanciero(proceso,registros){
  if(!String(proceso.tender_id||'').trim())return {disponible:false,motivo:'Falta identificar la licitación asociada.'};
  if(proceso.contract_amount===''||proceso.contract_amount==null)return {disponible:false,motivo:'Falta registrar el monto del contrato.'};
  const contrato=Number(proceso.contract_amount);
  if(!Number.isSafeInteger(contrato)||contrato<0)return {disponible:false,motivo:'El monto del contrato no es válido.'};
  const tipos=['Cuota planificada','Factura','Nota de crédito','Pago','Reverso'];
  const sumas=Object.fromEntries(tipos.map(t=>[t,0]));
  for(const r of registros){
    if(r.processId!==proceso.id||!tipos.includes(r.type))continue;
    if(r.amount==null||String(r.amount).trim()==='')return {disponible:false,motivo:'Existe un movimiento financiero sin monto; revísalo en el sistema de referencia.'};
    const monto=Number(r.amount);
    if(!Number.isSafeInteger(monto)||monto<0)return {disponible:false,motivo:'Existe un movimiento financiero con monto inválido; revísalo en el sistema de referencia.'};
    sumas[r.type]+=monto;
    if(!Number.isSafeInteger(sumas[r.type]))return {disponible:false,motivo:'Los montos exceden el rango seguro de cálculo.'};
  }
  const facturado=sumas.Factura-sumas['Nota de crédito'],pagado=sumas.Pago-sumas.Reverso;
  const saldo=facturado-pagado;
  if(![facturado,pagado,saldo].every(Number.isSafeInteger))return {disponible:false,motivo:'Los montos exceden el rango seguro de cálculo.'};
  return {disponible:true,contrato,planificado:sumas['Cuota planificada'],facturado,pagado,saldo};
}
