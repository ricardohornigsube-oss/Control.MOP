// Consulta de transición: solo lectura en la base que usa la página principal.
// No habilita usuarios ni convierte el almacenamiento local en una base compartida.
export const NOMBRE_BASE_REFERENCIA='mop-vista-publica-referencia-v1';

export function mapearCartera(registros){
  const servicios=[...new Set(registros.map(p=>String(p.serviceKey||'').trim()).filter(Boolean))]
    .sort((a,b)=>a.localeCompare(b,'es'));
  return {
    services:servicios.map(nombre=>({id:nombre,name:nombre})),
    processes:registros.map(p=>({id:p.id,name:p.name,service:p.serviceKey||'Sin servicio',
      service_id:String(p.serviceKey||'').trim(),stage:p.stage||'',responsible:p.owner||'',
      rfi_id:p.rfiId||'',tender_id:p.mp||'',rfi_year:p.year||'',tender_year:p.tenderYear||'',
      contract_amount:p.contractAmount??'',contract_start:p.contractStart||'',contract_months:p.contractMonths??'',contract_end:p.endDate||''}))
  };
}

export function leerCarteraReferencia(factory=globalThis.indexedDB){
  if(!factory)return Promise.reject(new Error('El navegador no permite consultar el almacenamiento local.'));
  return new Promise((resolve,reject)=>{
    const solicitud=factory.open(NOMBRE_BASE_REFERENCIA);
    let creada=false,bloqueada=false;
    // Si aún no hay una base anterior, cancelar la creación en vez de alterar datos.
    solicitud.onupgradeneeded=()=>{creada=true;solicitud.transaction.abort()};
    solicitud.onerror=()=>creada?resolve(mapearCartera([])):reject(new Error('No se pudo abrir la cartera local.'));
    solicitud.onblocked=()=>{bloqueada=true;reject(new Error('Cierra otras pestañas del sistema e inténtalo nuevamente.'))};
    solicitud.onsuccess=()=>{
      const db=solicitud.result;
      if(bloqueada){db.close();return}
      try{
        const tx=db.transaction('processes','readonly');
        const lectura=tx.objectStore('processes').getAll();
        let registros;
        lectura.onsuccess=()=>{registros=lectura.result};
        tx.oncomplete=()=>{db.close();resolve(mapearCartera(registros||[]))};
        tx.onabort=()=>{db.close();reject(new Error('No se pudo consultar la cartera local.'))};
        tx.onerror=()=>{};
      }catch(error){db.close();reject(new Error('La cartera local tiene un formato no compatible.'))}
    };
  });
}

// Consulta exclusivamente registros del expediente seleccionado, sin crear ni modificar datos.
export function leerRegistrosReferencia(procesoId,factory=globalThis.indexedDB){
  if(!factory)return Promise.reject(new Error('El navegador no permite consultar el almacenamiento local.'));
  return new Promise((resolve,reject)=>{
    const solicitud=factory.open(NOMBRE_BASE_REFERENCIA);
    let creada=false,bloqueada=false;
    solicitud.onupgradeneeded=()=>{creada=true;solicitud.transaction.abort()};
    solicitud.onerror=()=>creada?resolve([]):reject(new Error('No se pudo abrir la bitácora local.'));
    solicitud.onblocked=()=>{bloqueada=true;reject(new Error('Cierra otras pestañas del sistema e inténtalo nuevamente.'))};
    solicitud.onsuccess=()=>{
      const db=solicitud.result;
      if(bloqueada){db.close();return}
      try{
        const tx=db.transaction('records','readonly');
        const lectura=tx.objectStore('records').index('processId').getAll(procesoId);
        let registros=[];
        lectura.onsuccess=()=>{registros=lectura.result};
        tx.oncomplete=()=>{db.close();resolve(registros)};
        tx.onabort=()=>{db.close();reject(new Error('No se pudo consultar la bitácora local.'))};
        tx.onerror=()=>{};
      }catch(error){db.close();reject(new Error('La bitácora local tiene un formato no compatible.'))}
    };
  });
}
