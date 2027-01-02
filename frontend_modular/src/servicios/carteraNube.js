// Adaptador de prueba; no migra ni lee automáticamente la cartera local.
// El servidor y RLS deciden el acceso, nunca un perfil suministrado por el cliente.
function validarJson(valor, visitados = new WeakSet()) {
  if (valor === null || typeof valor === 'string' || typeof valor === 'boolean') return;
  if (typeof valor === 'number' && Number.isFinite(valor)) return;
  if (typeof valor !== 'object' || visitados.has(valor)) throw new Error('La información debe ser JSON válido, sin archivos ni referencias circulares.');
  if (!Array.isArray(valor) && Object.getPrototypeOf(valor) !== Object.prototype) throw new Error('Los archivos no pueden guardarse en la cartera de prueba.');
  if (Object.getOwnPropertySymbols(valor).length) throw new Error('La información debe ser JSON válido, sin archivos ni referencias circulares.');
  if (Array.isArray(valor)) {
    if (valor.length > 100000) throw new Error('La lista es demasiado grande para guardarla.');
    for (let i=0;i<valor.length;i++) if (!Object.hasOwn(valor,i)) throw new Error('La información debe ser JSON válido, sin archivos ni referencias circulares.');
    if (Object.keys(valor).some(k=>!/^(0|[1-9]\d*)$/.test(k) || Number(k)>=valor.length)) throw new Error('La información debe ser JSON válido, sin archivos ni referencias circulares.');
  } else if (Object.values(Object.getOwnPropertyDescriptors(valor)).some(d=>!d.enumerable || !Object.hasOwn(d,'value'))) {
    throw new Error('La información debe ser JSON válido, sin archivos ni referencias circulares.');
  }
  visitados.add(valor);
  for (const entrada of Object.values(valor)) validarJson(entrada, visitados);
  visitados.delete(valor);
}

function validarDatos(datos, registro) {
  if (!datos || Array.isArray(datos) || typeof datos !== 'object') throw new Error('Los datos no son válidos.');
  validarJson(datos);
  if (typeof datos.id !== 'string' || !datos.id.trim() || datos.id.length > 200) throw new Error('El identificador no es válido.');
  if (registro && (typeof datos.processId !== 'string' || !datos.processId.trim() || datos.processId.length > 200)) throw new Error('Selecciona un proceso válido.');
  return datos;
}

function tabla(tipo) {
  if (tipo === 'proceso') return 'cartera_procesos_nube';
  if (tipo === 'registro') return 'cartera_registros_nube';
  throw new Error('Tipo de registro no admitido.');
}

export async function listarCarteraNube(cliente, tipo) {
  const {data,error} = await cliente.from(tabla(tipo)).select('owner_id,id,datos,version,actualizado_en');
  if (error || !Array.isArray(data)) throw new Error('No fue posible consultar la cartera en AWS.');
  // La API limita una lectura a 1.000 filas. Nunca presentar el máximo como
  // cartera completa: las operaciones de sincronización podrían borrar datos.
  if (data.length >= 1000) throw new Error('La cartera es demasiado grande para consultarla completa de forma segura.');
  return data;
}

export async function crearCarteraNube(cliente, tipo, datos) {
  const registro = tipo === 'registro';
  const nombreTabla = tabla(tipo);
  validarDatos(datos, registro);
  const fila = {id:datos.id, datos, ...(registro ? {proceso_id:datos.processId} : {})};
  const {data,error} = await cliente.from(nombreTabla).insert(fila).select('owner_id,id,datos,version,actualizado_en').single();
  if (error || !data) throw new Error('No se pudo confirmar el guardado; revisa la cartera antes de reintentar.');
  return data;
}

export async function actualizarCarteraNube(cliente, tipo, original, datos) {
  const registro = tipo === 'registro';
  const nombreTabla = tabla(tipo);
  validarDatos(datos, registro);
  if (!original || typeof original.owner_id !== 'string' || !original.owner_id || typeof original.version !== 'string' || !original.version || original.id !== datos.id)
    throw new Error('Actualiza la lista antes de guardar.');
  const cambios = {datos, ...(registro ? {proceso_id:datos.processId} : {})};
  const {data,error} = await cliente.from(nombreTabla).update(cambios).eq('owner_id',original.owner_id).eq('id',datos.id).eq('version',original.version).select('owner_id,id,datos,version,actualizado_en');
  if (error || !Array.isArray(data)) throw new Error('No se pudo confirmar el guardado; revisa la cartera antes de reintentar.');
  if (data.length !== 1) throw new Error('El registro cambió o ya no tienes permiso; actualiza la lista antes de guardar.');
  return data[0];
}

// La eliminación exige la versión leída y nunca borra por lote ni en cascada.
// Los procesos con registros asociados son rechazados por la base de datos.
export async function eliminarCarteraNube(cliente, tipo, original) {
  const nombreTabla = tabla(tipo);
  if (!original || typeof original.owner_id !== 'string' || !original.owner_id || typeof original.id !== 'string' || !original.id || typeof original.version !== 'string' || !original.version)
    throw new Error('Actualiza la lista antes de eliminar.');
  const {data,error} = await cliente.from(nombreTabla).delete().eq('owner_id',original.owner_id).eq('id',original.id).eq('version',original.version).select('id');
  if (error || !Array.isArray(data)) throw new Error('No se pudo eliminar el registro. Revisa sus antecedentes y vuelve a consultar.');
  if (data.length !== 1) throw new Error('El registro cambió o ya no tienes permiso; actualiza la lista antes de eliminar.');
}

// Ejecuta el conjunto completo en una transacción del servidor. Nunca acepta
// propietarios del navegador ni reintenta automáticamente una respuesta incierta.
export async function aplicarLoteCarteraNube(cliente, operaciones) {
  if (!Array.isArray(operaciones) || operaciones.length < 1 || operaciones.length > 100)
    throw new Error('Selecciona entre 1 y 100 operaciones.');
  const lote = operaciones.map(operacion => {
    if (!operacion || typeof operacion !== 'object' || Array.isArray(operacion)) throw new Error('Operación no válida.');
    const {tipo, accion, id, version, datos} = operacion;
    tabla(tipo);
    if (!['crear','editar','eliminar'].includes(accion) || typeof id !== 'string' || !id.trim() || id.length > 200)
      throw new Error('Operación no válida.');
    const item = {tipo, accion, id};
    if (accion !== 'crear') {
      if (typeof version !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(version))
        throw new Error('Actualiza la lista antes de guardar.');
      item.version = version;
    }
    if (accion !== 'eliminar') {
      validarDatos(datos, tipo === 'registro');
      if (datos.id !== id) throw new Error('El identificador no coincide.');
      item.datos = datos;
    }
    return item;
  });
  if (new TextEncoder().encode(JSON.stringify(lote)).length > 1000000) throw new Error('El lote es demasiado grande.');
  const {data,error} = await cliente.rpc('cartera_aplicar_lote',{lote});
  if (error || !Array.isArray(data) || data.length !== lote.length)
    throw new Error('No se pudo confirmar el guardado completo. Actualiza la cartera antes de reintentar.');
  if (data.some((resultado, indice) => resultado?.id !== lote[indice].id || resultado?.tipo !== lote[indice].tipo || typeof resultado?.version !== 'string'))
    throw new Error('No se pudo confirmar el guardado completo. Actualiza la cartera antes de reintentar.');
  return data;
}
