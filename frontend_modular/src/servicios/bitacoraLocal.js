import {NOMBRE_BASE_REFERENCIA} from './carteraReferencia.js';

export const TIPOS_BITACORA=['Hito de implementación','Acuerdo de proyecto','Aprendizaje para renovación'];

export function validarNota(procesoId,datos){
  const detail=String(datos.detail||'').trim();
  if(!procesoId||!TIPOS_BITACORA.includes(datos.type)||!detail||detail.length>1000)throw new Error('Selecciona un tipo permitido y escribe un detalle de hasta 1.000 caracteres.');
  if(datos.date){
    const fecha=String(datos.date);
    const normalizada=new Date(fecha+'T00:00:00.000Z');
    if(!/^\d{4}-\d{2}-\d{2}$/.test(fecha)||Number.isNaN(normalizada.getTime())||normalizada.toISOString().slice(0,10)!==fecha)
      throw new Error('La fecha no es válida.');
  }
  return {processId:procesoId,type:datos.type,detail,date:datos.date||'',reference:String(datos.reference||'').trim().slice(0,200)};
}

// Nunca crea la base de referencia. Comprueba el proceso en la misma transacción.
export function agregarNotaLocal(procesoId,datos,factory=globalThis.indexedDB,crearId=()=>globalThis.crypto.randomUUID()){
  let nota;try{nota={...validarNota(procesoId,datos),id:crearId()}}catch(e){return Promise.reject(e)}
  if(!factory)return Promise.reject(new Error('El navegador no permite acceder al almacenamiento local.'));
  return new Promise((resolve,reject)=>{
    const solicitud=factory.open(NOMBRE_BASE_REFERENCIA);let creada=false,bloqueada=false;
    solicitud.onupgradeneeded=()=>{creada=true;solicitud.transaction.abort()};
    solicitud.onerror=()=>reject(new Error(creada?'Primero abre el sistema de referencia para iniciar la cartera.':'No se pudo abrir la cartera local.'));
    solicitud.onblocked=()=>{bloqueada=true;reject(new Error('Cierra otras pestañas del sistema e inténtalo nuevamente.'))};
    solicitud.onsuccess=()=>{const db=solicitud.result;if(bloqueada){db.close();return}try{
      const tx=db.transaction(['processes','records'],'readwrite');let sinProceso=false;
      const consulta=tx.objectStore('processes').get(procesoId);
      consulta.onsuccess=()=>{if(!consulta.result){sinProceso=true;tx.abort();return}tx.objectStore('records').add(nota)};
      tx.oncomplete=()=>{db.close();resolve(nota)};
      tx.onabort=()=>{db.close();reject(new Error(sinProceso?'El proceso ya no existe; vuelve a la cartera.':'No se pudo guardar la nota.'))};
      tx.onerror=()=>{};
    }catch(e){db.close();reject(new Error('La cartera local tiene un formato no compatible.'))}};
  });
}
