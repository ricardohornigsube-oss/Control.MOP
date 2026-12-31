function fechaReal(fecha){
  if(typeof fecha!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(fecha)||fecha.startsWith('0000-'))return false;
  const d=new Date(fecha+'T00:00:00Z');return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===fecha;
}
export function validarContratoPrueba({licitacionId,identificador,proveedor,monto,inicio,termino}){
  const id=Number(licitacionId),referencia=String(identificador||'').trim(),nombre=String(proveedor||'').trim();
  const textoMonto=String(monto??'').trim(),valor=Number(textoMonto);
  if(!Number.isSafeInteger(id)||id<1)throw new Error('Selecciona una licitación válida.');
  if(!referencia||referencia.length>120||!nombre||nombre.length>200)throw new Error('Completa identificador y proveedor.');
  if(!/^\d+$/.test(textoMonto)||!Number.isSafeInteger(valor)||valor<0)throw new Error('Ingresa un monto CLP entero y válido.');
  if(!fechaReal(inicio)||!fechaReal(termino)||termino<inicio)throw new Error('Revisa las fechas de inicio y término.');
  return {licitacion_id:id,identificador:referencia,proveedor:nombre,monto_clp:valor,fecha_inicio:inicio,fecha_termino:termino};
}
export async function cargarContratosPrueba(cliente,licitacionId){
  const {data,error}=await cliente.from('contratos_prueba').select('id,licitacion_id,identificador,proveedor,monto_clp,fecha_inicio,fecha_termino,created_at').eq('licitacion_id',licitacionId).order('created_at',{ascending:false});
  if(error)throw new Error('No fue posible consultar los contratos de prueba.');return data||[];
}
export async function guardarContratoPrueba(cliente,datos){
  const {error}=await cliente.from('contratos_prueba').insert(validarContratoPrueba(datos));
  if(error)throw new Error('No fue posible confirmar el registro. Revisa la lista antes de intentarlo nuevamente.');
}
