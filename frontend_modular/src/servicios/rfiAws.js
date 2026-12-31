export function validarRfiPrueba({iniciativaId, identificador, estado, descripcion}) {
  const id = Number(iniciativaId);
  const referencia = String(identificador || '').trim();
  const detalle = String(descripcion || '').trim();
  if (!Number.isSafeInteger(id) || id < 1) throw new Error('Selecciona una iniciativa válida.');
  if (!referencia || referencia.length > 120) throw new Error('Ingresa un identificador de hasta 120 caracteres.');
  if (!['en preparación', 'publicada', 'cerrada'].includes(estado)) throw new Error('Selecciona un estado válido.');
  if (detalle.length > 2000) throw new Error('La descripción no puede superar 2000 caracteres.');
  return {iniciativa_id:id, identificador:referencia, estado, descripcion:detalle};
}

export async function cargarRfiPrueba(cliente, iniciativaId) {
  const {data,error} = await cliente.from('rfi_prueba').select('id,iniciativa_id,identificador,estado,descripcion,created_at').eq('iniciativa_id',iniciativaId).order('created_at',{ascending:false});
  if (error) throw new Error('No fue posible consultar los RFI de prueba.');
  return data || [];
}

export async function guardarRfiPrueba(cliente, datos) {
  const {error} = await cliente.from('rfi_prueba').insert(validarRfiPrueba(datos));
  if (error) throw new Error('No fue posible confirmar el registro. Revisa la lista antes de intentarlo nuevamente.');
}
