import {NOMBRE_BASE_REFERENCIA} from './carteraReferencia.js';

export function crearRespaldo(procesos,registros,fecha=new Date(),pacGlobal=[]){
  if(!Array.isArray(procesos)||!Array.isArray(registros)||!Array.isArray(pacGlobal))throw new Error('No se pudo validar la información del respaldo.');
  return {schema:'mop-rc5-prototype',version:1,exportedAt:fecha.toISOString(),processes:procesos,records:registros,pacGlobal};
}

// Instantánea consistente: procesos, registros y PAC se leen en una transacción.
export function leerRespaldoLocal(factory=globalThis.indexedDB){
  if(!factory)return Promise.reject(new Error('El navegador no permite consultar el almacenamiento local.'));
  return new Promise((resolve,reject)=>{
    const solicitud=factory.open(NOMBRE_BASE_REFERENCIA);let creada=false,bloqueada=false;
    solicitud.onupgradeneeded=()=>{creada=true;solicitud.transaction.abort()};
    solicitud.onerror=()=>reject(new Error(creada?'No existe una cartera local para respaldar.':'No se pudo abrir la cartera local.'));
    solicitud.onblocked=()=>{bloqueada=true;reject(new Error('Cierra otras pestañas del sistema e inténtalo nuevamente.'))};
    solicitud.onsuccess=()=>{const db=solicitud.result;if(bloqueada){db.close();return}try{
      const tx=db.transaction(['processes','records','settings'],'readonly');
      const procesos=tx.objectStore('processes').getAll(),registros=tx.objectStore('records').getAll(),pac=tx.objectStore('settings').get('pacGlobalV1');
      tx.oncomplete=()=>{db.close();try{if(pac.result != null && !Array.isArray(pac.result.items))throw new Error('No se pudo validar el presupuesto PAC del respaldo.');resolve(crearRespaldo(procesos.result,registros.result,new Date(),pac.result == null ? [] : pac.result.items))}catch(e){reject(e)}};
      tx.onabort=()=>{db.close();reject(new Error('No fue posible leer todos los datos del respaldo.'))};
      tx.onerror=()=>{};
    }catch(e){db.close();reject(new Error('La cartera local tiene un formato no compatible.'))}};
  });
}
